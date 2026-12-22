"""Public pages that anyone can read without Jira: the setup guide and the privacy note."""
from pathlib import Path

from fastapi import APIRouter
from fastapi.responses import HTMLResponse

_FOLDER = Path(__file__).parent / "pages"
_STYLE = (_FOLDER / "style.css").read_text()

router = APIRouter(default_response_class=HTMLResponse)


def _page(name: str) -> str:
    content = (_FOLDER / f"{name}.html").read_text()
    return (
        '<!doctype html><html lang="en"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width, initial-scale=1">'
        f"<title>Catch Me Up</title><style>{_STYLE}</style></head><body><main>{content}</main></body></html>"
    )


@router.get("/guide")
def guide() -> str:
    """Explain how to install and try the app."""
    return _page("guide")


@router.get("/privacy")
def privacy() -> str:
    """Say what the app stores and who receives it."""
    return _page("privacy")
