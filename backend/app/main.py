"""FastAPI entry point."""
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app import jobs
from app.ai.client import AiBusy
from app.auth import Caller, get_caller
from app.changes.briefing import build_briefing
from app.db import create_tables, get_pool
from app.public_pages import router as pages_router
from app.routes import router
from app.rovo import router as rovo_router
from app.teach.course import build_course
from app.teach.task import explain_task

logging.basicConfig(level=logging.INFO)
logging.getLogger("httpx2").setLevel(logging.WARNING)


@asynccontextmanager
async def _lifespan(_app: FastAPI) -> AsyncIterator[None]:
    create_tables()
    jobs.register("course", build_course)
    jobs.register("briefing", build_briefing)
    jobs.register("task", explain_task)
    jobs.start_worker()
    yield
    get_pool().close()


app = FastAPI(title="Catch Me Up", docs_url=None, redoc_url=None, openapi_url=None, lifespan=_lifespan)
app.include_router(router)
app.include_router(rovo_router)
app.include_router(pages_router)


@app.exception_handler(jobs.TooManyRequests)
@app.exception_handler(AiBusy)
def _too_busy(_request: Request, err: Exception) -> JSONResponse:
    return JSONResponse({"detail": str(err)}, status_code=429)


@app.exception_handler(RequestValidationError)
def _bad_input(_request: Request, err: RequestValidationError) -> JSONResponse:
    message = str(err.errors()[0]["msg"]).removeprefix("Value error, ")
    return JSONResponse({"detail": message}, status_code=422)


@app.get("/health")
@app.post("/health")  # Jira's timer calls this so the free server does not fall asleep
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/me")
def me(caller: Annotated[Caller, Depends(get_caller)]) -> dict[str, str]:
    """Prove the signed connection from Jira works."""
    return {"cloudId": caller.cloud_id, "accountId": caller.account_id}
