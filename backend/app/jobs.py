"""Long work that runs in the background and survives restarts."""
import hashlib
import json
import logging
import threading
from collections.abc import Callable
from typing import Any

from psycopg.types.json import Jsonb

from app.ai.client import AiBusy
from app.auth import Caller
from app.db import get_pool
from app.ingest.git import RepoError

logger = logging.getLogger(__name__)

MAX_ATTEMPTS = 3
DAILY_REQUESTS = 25
# Raise this when explanations improve, so that new requests do not reuse older answers.
RESULTS_VERSION = 4
# A job that has not reported for this long was cut off by a restart.
ABANDONED_AFTER = "5 minutes"
CHECK_SECONDS = 300

Report = Callable[[str, dict[str, Any] | None], None]
Handler = Callable[[dict[str, Any], Report], dict[str, Any]]

_handlers: dict[str, Handler] = {}
_wake = threading.Event()


def register(kind: str, handler: Handler) -> None:
    _handlers[kind] = handler


class TooManyRequests(Exception):
    """This person has asked for a lot today."""


def submit(caller: Caller, kind: str, params: dict[str, Any]) -> str:
    """Queue work, or reuse the same work done earlier. Returns the job ID."""
    key = hashlib.sha256(json.dumps([RESULTS_VERSION, kind, params], sort_keys=True).encode()).hexdigest()
    with get_pool().connection() as connection:
        today = connection.execute(
            """SELECT count(*) AS n FROM requests
            WHERE cloud_id = %s AND account_id = %s AND created_at > now() - interval '1 day'
            AND job_id NOT IN (SELECT id FROM jobs WHERE cache_key = %s)""",
            (caller.cloud_id, caller.account_id, key),
        ).fetchone()["n"]
        if today >= DAILY_REQUESTS:
            raise TooManyRequests("You have reached today's limit. Please come back tomorrow.")
        job = connection.execute(
            """INSERT INTO jobs (cache_key, kind, params) VALUES (%s, %s, %s)
            ON CONFLICT (cache_key) DO UPDATE SET
                status = CASE WHEN jobs.status = 'failed' THEN 'queued' ELSE jobs.status END,
                attempts = CASE WHEN jobs.status = 'failed' THEN 0 ELSE jobs.attempts END,
                error = NULL
            RETURNING id""",
            (key, kind, Jsonb(params)),
        ).fetchone()
        connection.execute(
            """INSERT INTO requests (cloud_id, account_id, job_id) VALUES (%s, %s, %s)
            ON CONFLICT (cloud_id, account_id, job_id) DO UPDATE SET created_at = now()""",
            (caller.cloud_id, caller.account_id, job["id"]),
        )
    _wake.set()
    return str(job["id"])


def find(caller: Caller, job_id: str) -> dict[str, Any] | None:
    """Return a job only to someone who asked for it."""
    with get_pool().connection() as connection:
        return connection.execute(
            """SELECT j.id::text, j.kind, j.params, j.status, j.stage, j.error, j.result, r.lessons_done
            FROM jobs j JOIN requests r ON r.job_id = j.id
            WHERE j.id = %s AND r.cloud_id = %s AND r.account_id = %s""",
            (job_id, caller.cloud_id, caller.account_id),
        ).fetchone()


def recent(caller: Caller, limit: int = 20) -> list[dict[str, Any]]:
    with get_pool().connection() as connection:
        return connection.execute(
            """SELECT j.id::text, j.kind, j.params, j.status, r.created_at::text
            FROM jobs j JOIN requests r ON r.job_id = j.id
            WHERE r.cloud_id = %s AND r.account_id = %s ORDER BY r.created_at DESC LIMIT %s""",
            (caller.cloud_id, caller.account_id, limit),
        ).fetchall()


def mark_lesson(caller: Caller, job_id: str, lesson: int) -> None:
    """Remember that this reader finished a lesson."""
    with get_pool().connection() as connection:
        connection.execute(
            """UPDATE requests SET lessons_done = array_append(lessons_done, %s)
            WHERE job_id = %s AND cloud_id = %s AND account_id = %s AND NOT %s = ANY(lessons_done)""",
            (lesson, job_id, caller.cloud_id, caller.account_id, lesson),
        )


def start_worker() -> None:
    """Start the one background thread. One job at a time keeps memory low."""
    threading.Thread(target=_work_forever, name="jobs", daemon=True).start()


def _work_forever() -> None:
    while True:
        try:
            while run_next():
                pass
        except Exception:
            logger.exception("The job runner hit a problem and will try again")
        _wake.wait(CHECK_SECONDS)
        _wake.clear()


def run_next() -> bool:
    """Run one waiting job. Returns False when there is none."""
    with get_pool().connection() as connection:
        job = connection.execute(
            """UPDATE jobs SET status = 'running', attempts = attempts + 1, updated_at = now()
            WHERE id = (
                SELECT id FROM jobs
                WHERE kind = ANY(%s)
                AND (status = 'queued' OR (status = 'running' AND updated_at < now() - %s::interval))
                ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED
            ) RETURNING id, kind, params, attempts""",
            (list(_handlers), ABANDONED_AFTER),
        ).fetchone()
    if job is None:
        return False
    if job["attempts"] > MAX_ATTEMPTS:
        _finish(job["id"], "failed", error="This kept getting interrupted. Please try again.")
        return True
    _run(job)
    return True


def _run(job: dict[str, Any]) -> None:
    def report(stage: str, partial: dict[str, Any] | None = None) -> None:
        with get_pool().connection() as connection:
            connection.execute(
                "UPDATE jobs SET stage = %s, result = coalesce(%s, result), updated_at = now() WHERE id = %s",
                (stage, Jsonb(partial) if partial else None, job["id"]),
            )

    try:
        _finish(job["id"], "done", result=_handlers[job["kind"]](job["params"], report))
    except (RepoError, AiBusy) as err:
        _finish(job["id"], "failed", error=str(err))
    except Exception:
        logger.exception("Job %s failed", job["id"])
        _finish(job["id"], "failed", error="Something went wrong on our side. Please try again.")


def _finish(job_id: str, status: str, result: dict[str, Any] | None = None, error: str | None = None) -> None:
    with get_pool().connection() as connection:
        connection.execute(
            """UPDATE jobs SET status = %s, stage = '', error = %s, result = coalesce(%s, result),
            updated_at = now() WHERE id = %s""",
            (status, error, Jsonb(result) if result else None, job_id),
        )
