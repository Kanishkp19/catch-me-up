"""What the Jira app can ask the backend to do."""
from datetime import date, datetime, time, timedelta, timezone
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator, model_validator
from pydantic.alias_generators import to_camel

from app import jobs
from app.ai.voice import DEFAULT_TONE
from app.auth import Caller, get_caller
from app.ingest.git import RepoError, parse_repo_url
from app.teach.questions import answer_question

MAX_FOCUS_PATHS = 10
MAX_DESCRIPTION_CHARS = 4000
Text = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]
SignedIn = Annotated[Caller, Depends(get_caller)]

router = APIRouter()


class _Request(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class CourseRequest(_Request):
    repo_url: Text
    tone: Text = DEFAULT_TONE

    @field_validator("repo_url")
    @classmethod
    def _check_repo(cls, value: str) -> str:
        try:
            return parse_repo_url(value).url
        except RepoError as err:
            raise ValueError(str(err)) from err

    @field_validator("tone")
    @classmethod
    def _fill_tone(cls, value: str) -> str:
        return value or DEFAULT_TONE


class BriefingRequest(CourseRequest):
    since: date
    until: date
    focus: Annotated[list[Text], Field(max_length=MAX_FOCUS_PATHS)] = []
    author: Text = ""

    @model_validator(mode="after")
    def _check_dates(self) -> "BriefingRequest":
        if self.since > self.until:
            raise ValueError("The first day away must be before the last day away")
        return self

    def job_params(self) -> dict[str, Any]:
        """Cover both days in full."""
        first = datetime.combine(self.since, time.min, timezone.utc)
        last = datetime.combine(self.until + timedelta(days=1), time.min, timezone.utc)
        return self.model_dump(by_alias=True) | {"since": first.isoformat(), "until": last.isoformat()}


class TaskRequest(CourseRequest):
    issue_key: Annotated[str, StringConstraints(pattern=r"^[A-Z][A-Z0-9_]{1,20}-\d{1,9}$")]
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]
    description: Annotated[str, StringConstraints(strip_whitespace=True)] = ""

    @field_validator("description")
    @classmethod
    def _shorten(cls, value: str) -> str:
        return value[:MAX_DESCRIPTION_CHARS]


class QuestionRequest(_Request):
    question: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=500)]


@router.post("/courses", status_code=status.HTTP_202_ACCEPTED)
def start_course(caller: SignedIn, body: CourseRequest) -> dict[str, str]:
    return {"id": jobs.submit(caller, "course", body.model_dump(by_alias=True))}


@router.post("/briefings", status_code=status.HTTP_202_ACCEPTED)
def start_briefing(caller: SignedIn, body: BriefingRequest) -> dict[str, str]:
    return {"id": jobs.submit(caller, "briefing", body.job_params())}


@router.post("/tasks", status_code=status.HTTP_202_ACCEPTED)
def start_task(caller: SignedIn, body: TaskRequest) -> dict[str, str]:
    return {"id": jobs.submit(caller, "task", body.model_dump(by_alias=True))}


@router.get("/jobs")
def list_jobs(caller: SignedIn) -> list[dict[str, Any]]:
    return jobs.recent(caller)


@router.get("/jobs/{job_id}")
def get_job(caller: SignedIn, job_id: UUID) -> dict[str, Any]:
    return _own_job(caller, job_id)


@router.post("/jobs/{job_id}/lessons/{lesson}/done")
def finish_lesson(caller: SignedIn, job_id: UUID, lesson: int) -> dict[str, str]:
    job = _own_job(caller, job_id)
    if not 0 <= lesson < len((job["result"] or {}).get("lessons", [])):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "There is no such lesson")
    jobs.mark_lesson(caller, str(job_id), lesson)
    return {"status": "saved"}


@router.post("/jobs/{job_id}/questions")
def ask_question(caller: SignedIn, job_id: UUID, body: QuestionRequest) -> dict[str, Any]:
    job = _own_job(caller, job_id)
    if job["status"] != "done":
        raise HTTPException(status.HTTP_409_CONFLICT, "Please wait until this is finished")
    return answer_question(job, body.question)


def _own_job(caller: Caller, job_id: UUID) -> dict[str, Any]:
    job = jobs.find(caller, str(job_id))
    if job is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    return job
