"""The authors' words and the code shown to the AI."""
from datetime import UTC, datetime

import httpx2
import pytest

from app.changes import evidence
from app.changes.evidence import add_descriptions, important_files, share_space
from app.changes.groups import Group
from app.changes.history import Change
from app.ingest.git import RepoName

DAY = datetime(2026, 12, 9, tzinfo=UTC)
REPO = RepoName("a", "b")


def one_group():
    return Group([Change("s1", DAY, "Asha", "Change a workflow", "", ("a.py",), 1, 7, frozenset())])


def test_should_add_the_pull_request_description_without_hidden_notes(monkeypatch):
    reply = httpx2.Response(
        200, json={"items": [{"number": 7, "body": "<!-- template -->GitHub blocks it."}]}, request=httpx2.Request("GET", "https://x")
    )
    monkeypatch.setattr(evidence.httpx2, "get", lambda *args, **kwargs: reply)
    group = one_group()
    add_descriptions(REPO, [group], DAY, DAY)
    assert group.changes[0].body == "GitHub blocks it."


def test_should_carry_on_when_github_refuses(monkeypatch):
    reply = httpx2.Response(403, request=httpx2.Request("GET", "https://x"))
    monkeypatch.setattr(evidence.httpx2, "get", lambda *args, **kwargs: reply)
    group = one_group()
    add_descriptions(REPO, [group], DAY, DAY)
    assert group.changes[0].body == ""


def test_should_put_code_before_tests_and_documents():
    paths = ["docs/a.md", "tests/test_a.py", "src/a.py", "src/core.py", "yarn.lock"]
    assert important_files(paths, {"src/core.py": 5}) == ["src/core.py", "src/a.py", "tests/test_a.py", "docs/a.md"]


@pytest.mark.parametrize("parts", [["x" * 500, "short"], ["short", "x" * 500], ["a" * 90, "b" * 90]])
def test_should_show_part_of_every_file(parts):
    shown = share_space(parts, 100).split("\n\n")
    assert len(shown) == len(parts)
    assert all(text.replace("\n(cut short)", "") for text in shown)
    assert sum(len(text.replace("\n(cut short)", "")) for text in shown) <= 100
