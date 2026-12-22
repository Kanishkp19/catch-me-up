"""Explains one Jira task: what it asks for, and where in the code to begin."""
import json
import re
from collections import Counter
from typing import Any

from pydantic import BaseModel, ConfigDict

from app.ai.client import ask
from app.ai.voice import teacher
from app.changes.history import Change, read_history
from app.ingest.git import parse_repo_url
from app.ingest.paths import is_test
from app.ingest.project import Project, download, read_project
from app.jobs import Report

MIN_WORD_LENGTH = 4
LIKELY_FILES = 8
QUOTED_FILES = 3
QUOTED_CHARS = 2200
EARLIER_CHANGES = 5
PATH_WEIGHT = 3
_COMMON = {"this", "that", "with", "from", "when", "should", "have", "will", "must", "user", "users", "task", "need", "make", "code", "file", "into", "then", "them", "they", "what", "where", "which", "some", "there"}


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Place(_Strict):
    path: str
    why: str


class TaskGuide(_Strict):
    in_simple_words: str
    background: str
    start_here: list[Place]
    steps: list[str]
    be_careful: str
    ask_your_team: list[str]


_SHAPE = """
Help the reader begin this Jira task.
- in_simple_words: what the task asks for and why someone would want it, in 40 to 80 words.
- background: what they must understand about the code first, in 60 to 120 words.
- start_here: 1 to 4 files, with paths copied exactly from the material, and why each matters.
- steps: 3 to 6 small steps in order. Suggest; do not claim the solution is certain.
- be_careful: what could break.
- ask_your_team: 1 to 3 questions about anything the task leaves unclear.
If the files do not seem to match the task, say so plainly in background."""


def explain_task(params: dict[str, Any], report: Report) -> dict[str, Any]:
    """Match the task's words to the code, then write a starting guide."""
    repo = parse_repo_url(params["repoUrl"])
    report("Downloading the project", None)
    with download(repo) as folder:
        report("Finding the code this task is about", None)
        project = read_project(repo, folder)
        words = f"{params['title']}\n{params['description']}"
        files = likely_files(project, words)
        earlier = [c for c in read_history(folder, None, None).changes if params["issueKey"] in c.jira_keys]
        report("Writing your guide", None)
        prompt = _prompt(project, params, files, earlier[:EARLIER_CHANGES])
        guide = ask(teacher(params["tone"]) + _SHAPE, prompt, TaskGuide).model_dump()
    guide["start_here"] = [
        place | {"url": project.link(place["path"])} for place in guide["start_here"] if place["path"] in project.imports
    ]
    guide["earlier"] = [
        {"title": c.title, "author": c.author, "url": f"{repo.url}/commit/{c.sha}"} for c in earlier[:EARLIER_CHANGES]
    ]
    return guide | {"repo": repo.url, "issueKey": params["issueKey"]}


def likely_files(project: Project, text: str) -> list[str]:
    """Rank files by how many of the task's words appear in their path and function names."""
    wanted = _words(text) - _COMMON
    found = {path: (_words(path), _words(" ".join(s.name for s in symbols))) for path, symbols in project.symbols.items()}
    spread = Counter(word for names, inside in found.values() for word in names | inside)
    scores = {
        path: sum(PATH_WEIGHT / spread[w] for w in wanted & names) + sum(1 / spread[w] for w in wanted & inside)
        for path, (names, inside) in found.items()
    }
    users = project.users
    ranked = sorted(scores, key=lambda p: (is_test(p), -scores[p], -users[p]))
    matched = [path for path in ranked if scores[path] > 0]
    return (matched or [p for p, _ in users.most_common() if p in project.imports] or ranked)[:LIKELY_FILES]


def _words(text: str) -> set[str]:
    split = re.sub(r"([a-z0-9])([A-Z])", r"\1 \2", text)
    found = {word for word in re.findall(r"[a-z0-9]+", split.lower()) if len(word) >= MIN_WORD_LENGTH}
    return found | {word.removesuffix("s") for word in found if len(word) > MIN_WORD_LENGTH}


def _prompt(project: Project, params: dict[str, Any], files: list[str], earlier: list[Change]) -> str:
    outline = [{"path": p, "contains": [s.name for s in project.symbols[p]][:15]} for p in files]
    quotes = "\n\n".join(f"FILE {p}\n{project.text(p)[:QUOTED_CHARS]}" for p in files[:QUOTED_FILES])
    task = {"key": params["issueKey"], "title": params["title"], "description": params["description"]}
    return (
        f"<material>\nTASK {json.dumps(task)}\n\nFILES THAT MATCH ITS WORDS {json.dumps(outline)}\n\n"
        f"EARLIER CHANGES FOR THIS TASK {json.dumps([c.title for c in earlier])}\n\n{quotes}\n</material>"
    )
