"""Lets Rovo, Atlassian's assistant, use the same teacher."""
import json
import logging
from datetime import date, timedelta
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Request
from pydantic import ValidationError

from app import jobs
from app.auth import Caller, get_site_caller
from app.routes import BriefingRequest, CourseRequest
from app.teach.questions import answer_question

logger = logging.getLogger(__name__)

DEFAULT_DAYS_AWAY = 14
STARTED = "I have started reading the project. This usually takes under two minutes. Ask me the same thing again soon."

router = APIRouter(prefix="/rovo")
SiteCaller = Annotated[Caller, Depends(get_site_caller)]


async def read_inputs(request: Request) -> dict[str, Any]:
    """Find the action's inputs, whether or not Forge wraps them in a payload."""
    try:
        body = json.loads(await request.body() or b"{}")
    except ValueError:
        body = {}
    logger.info("Rovo sent %s with fields %s", request.method, sorted(body) if isinstance(body, dict) else type(body))
    while isinstance(body, dict) and isinstance(body.get("payload") or body.get("inputs"), dict):
        body = body.get("payload") or body.get("inputs")
    return body if isinstance(body, dict) else {}


Inputs = Annotated[dict[str, Any], Depends(read_inputs)]


@router.post("/teach")
def teach(caller: SiteCaller, inputs: Inputs) -> dict[str, Any]:
    """Teach a codebase, or answer a question about it."""
    try:
        wanted = CourseRequest(repo_url=inputs.get("repoUrl", ""))
    except ValidationError as err:
        return _problem(err)
    job = _job(caller, "course", wanted.model_dump(by_alias=True))
    if job["status"] != "done":
        return _unfinished(job)
    question = str(inputs.get("question") or "").strip()[:500]
    if question:
        return {"status": "done"} | answer_question(job, question)
    lessons = [{"title": x["title"], "summary": x["opening"]} for x in job["result"]["lessons"]]
    return {"status": "done", "repo": wanted.repo_url, "lessons": lessons}


@router.post("/changes")
def explain_changes(caller: SiteCaller, inputs: Inputs) -> dict[str, Any]:
    """Explain what changed while the reader was away."""
    today = date.today()
    try:
        wanted = BriefingRequest(
            repo_url=inputs.get("repoUrl", ""),
            since=inputs.get("since") or today - timedelta(days=DEFAULT_DAYS_AWAY),
            until=inputs.get("until") or today,
        )
    except ValidationError as err:
        return _problem(err)
    job = _job(caller, "briefing", wanted.job_params())
    if job["status"] != "done":
        return _unfinished(job)
    result = job["result"]
    keys = ("headline", "whatChanged", "why", "meansForYou", "whatToDo", "sources")
    changes = [{key: change[key] for key in keys} for change in result["changes"]]
    return {"status": "done", "counts": result["coverage"], "story": result["story"], "changes": changes}


def _job(caller: Caller, kind: str, params: dict[str, Any]) -> dict[str, Any]:
    job = jobs.find(caller, jobs.submit(caller, kind, params))
    if job is None:
        raise RuntimeError("A job disappeared right after it was created")
    return job


def _unfinished(job: dict[str, Any]) -> dict[str, Any]:
    if job["status"] == "failed":
        return {"status": "failed", "message": job["error"]}
    return {"status": "working", "message": STARTED}


def _problem(err: ValidationError) -> dict[str, Any]:
    return {"status": "failed", "message": str(err.errors()[0]["msg"]).removeprefix("Value error, ")}
