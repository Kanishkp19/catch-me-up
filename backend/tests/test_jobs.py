"""Background jobs and privacy, against the real database."""
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app import jobs
from app.auth import Caller, get_caller, get_site_caller
from app.config import get_settings
from app.db import create_tables, get_pool
from app.ingest.git import RepoError
from app.main import app

pytestmark = pytest.mark.skipif(not get_settings().database_url, reason="DATABASE_URL is not set")


@pytest.fixture(scope="module", autouse=True)
def tables():
    create_tables()


@pytest.fixture
def kind(monkeypatch):
    """A job kind only this test knows, so a live server never picks it up."""
    name = f"test-{uuid4()}"
    monkeypatch.setattr(jobs, "_handlers", {name: lambda params, report: {"lessons": [params]}})
    yield name
    with get_pool().connection() as connection:
        connection.execute("DELETE FROM jobs WHERE kind = %s", (name,))


@pytest.fixture
def asha():
    return Caller(f"site-{uuid4()}", "asha")


@pytest.fixture
def client(asha):
    app.dependency_overrides[get_caller] = lambda: asha
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_should_run_a_job_once_and_reuse_it(kind, asha):
    first = jobs.submit(asha, kind, {"a": 1})
    assert jobs.run_next() is True
    assert jobs.submit(asha, kind, {"a": 1}) == first
    assert jobs.run_next() is False
    assert jobs.find(asha, first)["result"] == {"lessons": [{"a": 1}]}


def test_should_hide_jobs_from_other_people_and_sites(kind, asha):
    job = jobs.submit(asha, kind, {"a": 2})
    assert jobs.find(Caller(asha.cloud_id, "ben"), job) is None
    assert jobs.find(Caller("other-site", "asha"), job) is None


def test_should_explain_a_failure_and_allow_a_retry(kind, asha, monkeypatch):
    def fail(_params, _report):
        raise RepoError("This repo is private")

    monkeypatch.setitem(jobs._handlers, kind, fail)
    job = jobs.submit(asha, kind, {"a": 3})
    jobs.run_next()
    assert (jobs.find(asha, job)["status"], jobs.find(asha, job)["error"]) == ("failed", "This repo is private")
    jobs.submit(asha, kind, {"a": 3})
    assert jobs.find(asha, job)["status"] == "queued"


def test_should_pick_up_a_job_cut_off_by_a_restart(kind, asha):
    job = jobs.submit(asha, kind, {"a": 4})
    with get_pool().connection() as connection:
        connection.execute(
            "UPDATE jobs SET status = 'running', updated_at = now() - interval '1 hour' WHERE id = %s", (job,)
        )
    assert jobs.run_next() is True
    assert jobs.find(asha, job)["status"] == "done"


def test_should_save_lesson_progress_for_one_person(kind, asha, client):
    job = jobs.submit(asha, kind, {"a": 5})
    jobs.run_next()
    assert client.post(f"/jobs/{job}/lessons/0/done").status_code == 200
    assert client.post(f"/jobs/{job}/lessons/0/done").status_code == 200
    assert client.post(f"/jobs/{job}/lessons/9/done").status_code == 404
    assert client.get(f"/jobs/{job}").json()["lessons_done"] == [0]


@pytest.mark.parametrize(
    ("path", "body"),
    [
        ("/courses", {"repoUrl": "https://evil.com/a/b"}),
        ("/briefings", {"repoUrl": "https://github.com/a/b", "since": "2026-12-09", "until": "2026-12-01"}),
        ("/briefings", {"repoUrl": "https://github.com/a/b"}),
    ],
)
def test_should_refuse_bad_input(client, path, body):
    assert client.post(path, json=body).status_code == 422


def test_should_refuse_too_many_requests_in_a_day(kind, asha, monkeypatch):
    monkeypatch.setattr(jobs, "DAILY_REQUESTS", 1)
    jobs.submit(asha, kind, {"a": 6})
    with pytest.raises(jobs.TooManyRequests):
        jobs.submit(asha, kind, {"a": 7})


def test_should_tell_rovo_to_come_back_and_explain_bad_input(asha, client):
    app.dependency_overrides[get_site_caller] = lambda: asha
    assert client.post("/rovo/teach", json={"payload": {"repoUrl": "nonsense"}}).json()["status"] == "failed"
    reply = client.post("/rovo/teach", json={"payload": {"repoUrl": f"https://github.com/test/{uuid4()}"}})
    with get_pool().connection() as connection:
        connection.execute("DELETE FROM jobs WHERE id IN (SELECT job_id FROM requests WHERE cloud_id = %s)", (asha.cloud_id,))
    assert reply.json()["status"] == "working"
