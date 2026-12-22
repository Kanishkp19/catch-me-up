"""Collects what the AI needs to explain a change: the authors' own words, and the code that matters."""
import logging
import re
from collections.abc import Iterable, Mapping
from dataclasses import replace
from datetime import datetime
from pathlib import Path

import httpx2

from app.changes.groups import Group
from app.changes.history import Change
from app.ingest.git import RepoError, RepoName, run_git
from app.ingest.paths import is_test, noise_reason

logger = logging.getLogger(__name__)

SEARCH_URL = "https://api.github.com/search/issues"
PAGE_SIZE = 100
MAX_PAGES = 3
SEARCH_TIMEOUT_SECONDS = 10
MAX_DESCRIPTION_CHARS = 5000

DIFF_CHARS = 2600
FILES_IN_DIFF = 6
_DOCUMENT = re.compile(r"\.(md|mdx|rst|txt|adoc|po)$|(^|/)docs?/", re.I)
_HIDDEN_NOTE = re.compile(r"<!--.*?-->", re.S)
_DIFF_START = re.compile(r"^diff --git .*$", re.M)
_DIFF_LABELS = re.compile(r"^(index|---|similarity index|old mode|new mode) .*\n", re.M)


def add_descriptions(repo: RepoName, groups: list[Group], since: datetime, until: datetime) -> None:
    """Add each pull request's description, where authors usually write their reasons.

    Without them the explanations still work, so problems are logged and never stop a briefing.
    """
    wanted = {c.pull_request for g in groups for c in g.changes if c.pull_request}
    found = _find_descriptions(repo, wanted, since, until) if wanted else {}
    for group in groups:
        group.changes = [_with_description(change, found) for change in group.changes]


def _find_descriptions(repo: RepoName, wanted: set[int], since: datetime, until: datetime) -> dict[int, str]:
    query = f"repo:{repo.owner}/{repo.name} is:pr merged:{since.date()}..{until.date()}"
    found: dict[int, str] = {}
    for page in range(1, MAX_PAGES + 1):
        try:
            response = httpx2.get(
                SEARCH_URL,
                params={"q": query, "per_page": PAGE_SIZE, "page": page},
                timeout=SEARCH_TIMEOUT_SECONDS,
            )
            response.raise_for_status()
            items = response.json()["items"]
        except (httpx2.HTTPError, KeyError, ValueError) as err:
            logger.warning("Could not read pull request descriptions: %s", type(err).__name__)
            break
        found |= {item["number"]: item.get("body") or "" for item in items}
        if len(items) < PAGE_SIZE or wanted <= found.keys():
            break
    return found


def _with_description(change: Change, found: Mapping[int, str]) -> Change:
    text = _HIDDEN_NOTE.sub("", found.get(change.pull_request or 0, "")).strip()
    if not text or text in change.body:
        return change
    return replace(change, body=f"{text[:MAX_DESCRIPTION_CHARS]}\n{change.body}".strip())


def important_files(paths: Iterable[str], users: Mapping[str, int]) -> list[str]:
    """Put code first, then tests, then documents, and leave generated files out."""
    kept = [path for path in paths if noise_reason(path) is None]
    return sorted(kept, key=lambda p: (bool(_DOCUMENT.search(p)), is_test(p), -users.get(p, 0), p))


def read_diff(folder: Path, group: Group, users: Mapping[str, int]) -> str:
    """Show part of every important file, so one long file cannot hide the rest."""
    change = max(group.changes, key=lambda c: len(c.files))
    paths = important_files(change.files, users)[:FILES_IN_DIFF]
    if not paths:
        return "(only generated files changed)"
    try:
        # Old contents are downloaded only now, for these files.
        output = run_git(
            folder, "show", "--first-parent", "-m", "--no-renames", "--format=", "--unified=1", change.sha, "--", *paths
        )
    except RepoError:
        return "(code not available)"
    return share_space([_DIFF_LABELS.sub("", part).strip() for part in _DIFF_START.split(output) if part.strip()])


def share_space(parts: list[str], space: int = DIFF_CHARS) -> str:
    """Cut long parts so that all fit. Space that short parts leave over goes to the longer ones."""
    room: dict[int, int] = {}
    for left, index in zip(range(len(parts), 0, -1), sorted(range(len(parts)), key=lambda i: len(parts[i]))):
        room[index] = min(len(parts[index]), space // left)
        space -= room[index]
    return "\n\n".join(
        part[: room[i]] + ("\n(cut short)" if room[i] < len(part) else "") for i, part in enumerate(parts)
    )
