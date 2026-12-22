"""FastAPI entry point."""
from typing import Annotated

from fastapi import Depends, FastAPI

from app.auth import Caller, get_caller

app = FastAPI(title="Catch Me Up", docs_url=None, redoc_url=None, openapi_url=None)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/me")
def me(caller: Annotated[Caller, Depends(get_caller)]) -> dict[str, str]:
    """Prove the signed connection from Jira works."""
    return {"cloudId": caller.cloud_id, "accountId": caller.account_id}
