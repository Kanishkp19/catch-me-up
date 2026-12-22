"""Explains what changed while someone was away."""
import json
import re
from collections import Counter
from collections.abc import Iterable
from datetime import datetime, timedelta
from typing import Any

from pydantic import BaseModel, ConfigDict

from app.ai.client import ask
from app.ai.voice import teacher
from app.changes.evidence import add_descriptions, important_files, read_diff
from app.changes.groups import Group, group_changes, rank_groups
from app.changes.history import Change, read_history
from app.changes.noise import find_noise
from app.ingest.git import RepoError, parse_repo_url
from app.ingest.project import Project, download, read_project
from app.jobs import Report

EXPLAINED_GROUPS = 12
GROUPS_PER_REQUEST = 3
LISTED_GROUPS = 200
BODY_CHARS = 900
FILES_SHOWN = 12
RECENT_WORK = timedelta(days=180)
EXPLAIN_ATTEMPTS = 2
NOT_WRITTEN = "I could not explain this one. Please open the source below."
NO_REASON = "The authors did not write a reason that I could find."


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Explanation(_Strict):
    id: str
    headline: str
    what_changed: str
    before_and_after: str
    why_quote: str | None
    what_it_means_for_you: str
    what_to_do: str


class Explanations(_Strict):
    changes: list[Explanation]


class Story(_Strict):
    greeting: str
    big_picture: str
    read_first: list[str]


_CHANGE_SHAPE = """
Explain every change in the material, using its exact id in the id field. Never mention ids in the text.
Treat each change on its own. Never mix facts from one change into another.
Never add a currency, a unit or a fact that the material does not give.
- headline: at most 12 words, about the main point. The title usually names it; a file that happens to come first may not.
- what_changed: 60 to 110 words, for someone who has not seen it. Cover the whole change, not one file. The diff can be cut short, so do not guess at what is missing.
- before_and_after: one or two sentences: how it worked before, and how it works now.
- why_quote: copy, word for word, the sentence from "message" that gives the reason or the problem being solved. A title, a checklist or a note about how the change was made is not a reason. Use null if there is none.
- what_it_means_for_you: how it affects the reader's daily work, based on "why_it_ranked".
- what_to_do: one practical step, or "Nothing to do." when none is needed."""

_STORY_SHAPE = """
Welcome the reader back and tell them the story of what happened, from the summaries provided.
- greeting: one sentence.
- big_picture: 100 to 160 words that connect the changes into themes.
- read_first: the ids of the 3 changes to read first, copied exactly."""


def build_briefing(params: dict[str, Any], report: Report) -> dict[str, Any]:
    """Read the period, set noise aside, and explain what matters to this reader."""
    repo = parse_repo_url(params["repoUrl"])
    since, until = datetime.fromisoformat(params["since"]), datetime.fromisoformat(params["until"])
    report("Downloading the project and its history", None)
    with download(repo) as folder:
        report("Reading every change in your time away", None)
        project = read_project(repo, folder)
        history = read_history(folder, since, until)
        noise = find_noise(history.changes)
        kept = [change for change in history.changes if change.sha not in noise]
        focus = _reader_files(params, project, since)
        groups = rank_groups(group_changes(kept), project.imports, focus)
        briefing = _summary(project, history.changes, noise, groups, focus)
        system = teacher(params["tone"]) + _CHANGE_SHAPE
        top = groups[:EXPLAINED_GROUPS]
        add_descriptions(repo, top, since, until)
        for start in range(0, len(top), GROUPS_PER_REQUEST):
            report(f"Explaining changes {start + 1} to {min(start + GROUPS_PER_REQUEST, len(top))} of {len(top)}", briefing)
            briefing["changes"] += _explain(system, project, top[start : start + GROUPS_PER_REQUEST])
        if briefing["changes"]:
            report("Putting the story together", briefing)
            briefing["story"] = _tell_story(params["tone"], briefing)
    return briefing


def _reader_files(params: dict[str, Any], project: Project, since: datetime) -> set[str]:
    """Files the reader named, plus files they changed in the months before leaving."""
    named = [part.strip("/ ") for part in params.get("focus", []) if part.strip("/ ")]
    files = {p for p in project.imports for n in named if p == n or p.startswith(f"{n}/")}
    if named and not files:
        raise RepoError("None of the files or folders you named exist in this repo")
    author = params.get("author", "").strip().lower()
    if author:
        earlier = read_history(project.folder, since - RECENT_WORK, since).changes
        files |= {p for c in earlier if c.author.lower() == author for p in c.files if p in project.imports}
    return files


def _summary(
    project: Project, changes: list[Change], noise: dict[str, str], groups: list[Group], focus: set[str]
) -> dict[str, Any]:
    hidden = Counter()
    for change in changes:
        if change.sha in noise:
            hidden[noise[change.sha]] += change.commit_count
    explained, others = groups[:EXPLAINED_GROUPS], groups[EXPLAINED_GROUPS:]
    return {
        "repo": project.repo.url,
        "coverage": {
            "commits": sum(c.commit_count for c in changes),
            "explained": sum(g.commit_count for g in explained),
            "listed": sum(g.commit_count for g in others),
            "hidden": dict(hidden),
            "people": len({c.author for c in changes}),
            "yourFiles": len(focus),
        },
        "story": None,
        "changes": [],
        "others": [
            {"title": g.changes[0].title, "url": _url(project, g.changes[0]), "commits": g.commit_count}
            for g in others[:LISTED_GROUPS]
        ],
        "othersNotShown": max(len(others) - LISTED_GROUPS, 0),
    }


def _explain(system: str, project: Project, groups: list[Group]) -> list[dict[str, Any]]:
    # Models copy short numbers reliably, but sometimes garble commit IDs.
    waiting = {str(number): _describe(project, group) for number, group in enumerate(groups, 1)}
    written: dict[str, Explanation] = {}
    for _ in range(EXPLAIN_ATTEMPTS):
        material = json.dumps([{"id": key} | waiting[key] for key in waiting if key not in written], indent=0)
        answer = ask(system, f"<material>\n{material}\n</material>", Explanations)
        written |= {item.id: item for item in answer.changes if item.id in waiting}
        if len(written) == len(waiting):
            break
    return [_card(project, group, written.get(key)) for key, group in zip(waiting, groups)]


def _describe(project: Project, group: Group) -> dict[str, Any]:
    return {
        "titles": [c.title for c in group.changes][:5],
        "message": _messages(group)[:BODY_CHARS],
        "files": important_files(group.files, project.users)[:FILES_SHOWN],
        "file_count": len(group.files),
        "why_it_ranked": group.reasons or ["general change"],
        "diff": read_diff(project.folder, group, project.users),
    }


def _card(project: Project, group: Group, written: Explanation | None) -> dict[str, Any]:
    first = group.changes[0]
    quote = _checked_quote(written.why_quote if written else None, group)
    return {
        "id": _id(group),
        "headline": written.headline if written else first.title,
        "whatChanged": written.what_changed if written else NOT_WRITTEN,
        "beforeAndAfter": written.before_and_after if written else "",
        "why": quote or NO_REASON,
        "meansForYou": written.what_it_means_for_you if written else "",
        "whatToDo": written.what_to_do if written else "",
        "rankedBecause": group.reasons,
        "tickets": sorted({key for c in group.changes for key in c.jira_keys}),
        "sources": [
            {"title": c.title, "author": c.author, "date": c.date.date().isoformat(), "url": _url(project, c)}
            for c in group.changes
        ],
        "files": [{"path": p, "url": project.link(p)} for p in important_files(group.files, project.users) if p in project.imports][:FILES_SHOWN],
        "fileCount": len(group.files),
    }


def _checked_quote(quote: str | None, group: Group) -> str | None:
    """Keep a reason only when the people who made the change really wrote it."""
    if not quote:
        return None
    for change in group.changes:
        quote = quote.strip().removeprefix(change.title)
    wanted = _plain(quote)
    if not wanted or any(wanted in _plain(c.title) for c in group.changes):
        return None  # repeating the title is not a reason
    return quote.strip() if wanted in _plain(_messages(group)) else None


def _plain(text: str) -> str:
    return " ".join(re.sub(r"[`*_]", "", text).lower().split())


def _messages(group: Group) -> str:
    return "\n".join(f"{c.title}\n{c.body}" for c in group.changes)


def _tell_story(tone: str, briefing: dict[str, Any]) -> dict[str, Any]:
    known: Iterable[str] = [c["id"] for c in briefing["changes"]]
    material = json.dumps(
        [{"id": c["id"], "headline": c["headline"], "summary": c["whatChanged"]} for c in briefing["changes"]]
    )
    story = ask(teacher(tone) + _STORY_SHAPE, f"<material>\n{material}\n</material>", Story).model_dump()
    story["read_first"] = [i for i in story["read_first"] if i in known] or list(known)[:3]
    return story


def _id(group: Group) -> str:
    return group.changes[0].sha[:10]


def _url(project: Project, change: Change) -> str:
    if change.pull_request:
        return f"{project.repo.url}/pull/{change.pull_request}"
    return f"{project.repo.url}/commit/{change.sha}"
