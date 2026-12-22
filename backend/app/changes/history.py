"""Reads what landed on the main branch between two dates."""
import re
from collections import Counter
from dataclasses import dataclass, replace
from datetime import datetime
from pathlib import Path

from app.ingest.git import run_git

_RECORD, _FIELD, _END = "\x1e", "\x1f", "\x1d"
_MERGE_TITLE = re.compile(r"Merge pull request #(\d+) from \S+")
_SQUASH_NUMBER = re.compile(r"\(#(\d+)\)\s*$")
_JIRA_KEY = re.compile(r"\b([A-Z][A-Z0-9]{1,9})-(\d{1,6})\b")
_NOT_JIRA = {"UTF", "SHA", "CVE", "ISO", "RFC", "PEP", "CWE", "GHSA", "HTTP", "TLS", "MD", "AES", "UTC", "GMT"}


@dataclass(frozen=True)
class Change:
    """One step of the main branch: a merged pull request or a direct commit."""

    sha: str
    date: datetime
    author: str
    title: str
    body: str
    files: tuple[str, ...]
    commit_count: int
    pull_request: int | None
    jira_keys: frozenset[str]
    undone: bool = False


@dataclass(frozen=True)
class History:
    base_sha: str | None
    end_sha: str | None
    total_commits: int
    changes: list[Change]


def read_history(repo: Path, since: datetime | None, until: datetime | None) -> History:
    """Read the changes that landed from `since` up to, but not including, `until`.

    Every commit in the period is counted in exactly one change.
    """
    mainline = [
        (sha, datetime.fromisoformat(date))
        for sha, date in (
            line.split(" ", 1)
            for line in run_git(repo, "log", "--first-parent", "--format=%H %cI").splitlines()
        )
    ]
    end = next((sha for sha, date in mainline if until is None or date < until), None)
    base = next((sha for sha, date in mainline if since and date < since), None)
    if end is None or end == base:
        return History(base, end, 0, [])

    span = f"{base}..{end}" if base else end
    counts = _commits_per_step(repo, span)
    changes = [
        change
        for record in _read_steps(repo, span)
        if (change := _parse_step(record, counts))
    ]
    return History(base, end, sum(counts.values()), _without_temporary_files(repo, base, end, changes))


def _without_temporary_files(repo: Path, base: str | None, end: str, changes: list[Change]) -> list[Change]:
    """Forget files that were created and removed within the period: the reader will never see them."""
    lasting = _files_at(repo, end) | (_files_at(repo, base) if base else set())
    cleaned = []
    for change in changes:
        files = tuple(path for path in change.files if path in lasting)
        cleaned.append(replace(change, files=files, undone=bool(change.files) and not files))
    return cleaned


def _files_at(repo: Path, sha: str) -> set[str]:
    return set(run_git(repo, "-c", "core.quotepath=off", "ls-tree", "-r", "--name-only", sha).splitlines())


def _commits_per_step(repo: Path, span: str) -> Counter[str]:
    """Credit every commit to the first main-branch step that contains it."""
    parents = {
        sha: rest
        for sha, *rest in (
            line.split() for line in run_git(repo, "rev-list", "--parents", span).splitlines()
        )
    }
    steps = run_git(repo, "rev-list", "--first-parent", "--reverse", span).split()
    counts: Counter[str] = Counter()
    seen: set[str] = set()
    for step in steps:
        waiting = [step]
        while waiting:
            sha = waiting.pop()
            if sha in seen or sha not in parents:
                continue
            seen.add(sha)
            counts[step] += 1
            waiting.extend(parents[sha])
    return counts


def _read_steps(repo: Path, span: str) -> list[str]:
    layout = _RECORD + _FIELD.join(["%H", "%cI", "%an", "%s", "%b"]) + _END
    # -m compares each merge with the main branch before it, giving the merge's whole effect.
    output = run_git(
        repo, "-c", "core.quotepath=off", "log", "--first-parent", "-m", "--no-renames", "--name-only", f"--format={layout}", span
    )
    return output.split(_RECORD)[1:]


def _parse_step(record: str, counts: Counter[str]) -> Change:
    details, files = record.split(_END, 1)
    sha, date, author, title, body = details.split(_FIELD, 4)
    body = body.strip()
    merge = _MERGE_TITLE.match(title)
    squash = _SQUASH_NUMBER.search(title)
    text = f"{title}\n{body}"
    if merge and body:
        title, _, body = body.partition("\n")
    number = merge or squash
    return Change(
        sha=sha,
        date=datetime.fromisoformat(date),
        author=author,
        title=title.strip(),
        body=body.strip(),
        files=tuple(filter(None, files.splitlines())),
        commit_count=counts[sha],
        pull_request=int(number[1]) if number else None,
        jira_keys=frozenset(
            f"{project}-{n}" for project, n in _JIRA_KEY.findall(text) if project not in _NOT_JIRA
        ),
    )
