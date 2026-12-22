"""Turns a codebase into a short course, one lesson for each area."""
import hashlib
import json
from collections.abc import Iterable
from typing import Any

from pydantic import BaseModel, ConfigDict

from app.ai.client import ask
from app.ai.voice import teacher
from app.ingest.git import RepoError, parse_repo_url
from app.ingest.project import Project, download, read_project
from app.jobs import Report
from app.teach.areas import Area, find_areas

README_CHARS = 5000
OUTLINED_FILES = 8
SYMBOLS_PER_FILE = 14
QUOTED_FILES = 3
QUOTED_CHARS = 2600
LISTED_FILES = 40
OVERVIEW_FILES = 6
OVERVIEW_SYMBOLS = 6


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Section(_Strict):
    heading: str
    body: str
    files: list[str]


class Term(_Strict):
    term: str
    meaning: str


class Question(_Strict):
    question: str
    correct_answer: str
    wrong_answers: list[str]
    explanation: str


class Lesson(_Strict):
    title: str
    opening: str
    sections: list[Section]
    key_terms: list[Term]
    try_it: str
    quiz: list[Question]


_LESSON_SHAPE = """
Write 3 or 4 sections of 70 to 130 words each. Name real files and functions from the material.
In "files", list only paths copied exactly from the material.
Give 2 to 4 key terms, one small thing to try, and 2 quiz questions,
each with one correct answer and 2 wrong answers of similar length. "try_it" must be safe and use only what the material shows.
Mention a feature only if the material shows it. Do not guess what a file does from its name."""


def build_course(params: dict[str, Any], report: Report) -> dict[str, Any]:
    """Read the repo and write its lessons, saving each one as soon as it is ready."""
    repo = parse_repo_url(params["repoUrl"])
    report("Downloading the project", None)
    with download(repo) as folder:
        report("Reading every file and working out what uses what", None)
        project = read_project(repo, folder)
        areas = find_areas(project)
        if not areas:
            raise RepoError("This repo has no files we can teach from")
        course = _summary(project, areas)
        system = teacher(params["tone"]) + _LESSON_SHAPE
        prompts = [_overview_prompt(project, areas)] + [_area_prompt(project, area) for area in areas]
        for number, (prompt, area) in enumerate(zip(prompts, [None, *areas], strict=True), start=1):
            report(f"Writing lesson {number} of {len(prompts)}", course)
            course["lessons"].append(_finish_lesson(ask(system, prompt, Lesson), area, project))
    return course


def _summary(project: Project, areas: list[Area]) -> dict[str, Any]:
    taught = {path for area in areas for path in area.files}
    return {
        "repo": project.repo.url,
        "sha": project.sha,
        "coverage": {
            "filesRead": len(project.imports),
            "filesInLessons": len(taught),
            "functionsAndClasses": sum(map(len, project.symbols.values())),
            "skipped": project.skipped,
        },
        "areas": [{"name": area.name, "files": len(area.files)} for area in areas],
        "lessons": [],
    }


def _finish_lesson(lesson: Lesson, area: Area | None, project: Project) -> dict[str, Any]:
    """Drop anything the AI made up, and add links to the real files."""
    data = lesson.model_dump()
    for section in data["sections"]:
        section["files"] = [
            {"path": path, "url": project.link(path)} for path in dict.fromkeys(section["files"]) if path in project.imports
        ]
    data["quiz"] = [_finish_question(q) for q in lesson.quiz if q.wrong_answers and q.correct_answer not in q.wrong_answers]
    data["area"] = area.name if area else None
    data["allFiles"] = [{"path": p, "url": project.link(p)} for p in area.files] if area else []
    return data


def _finish_question(question: Question) -> dict[str, Any]:
    """Mix the answers in a fixed order. The AI writes the right answer out, because it can miscount positions."""
    options = sorted(
        {question.correct_answer, *question.wrong_answers},
        key=lambda text: hashlib.sha256(f"{question.question}{text}".encode()).digest(),
    )
    return {
        "question": question.question,
        "options": options,
        "correct_option": options.index(question.correct_answer),
        "explanation": question.explanation,
    }


def _readme(project: Project) -> str:
    path = next((p for p in project.imports if "/" not in p and p.lower().startswith("readme")), None)
    return project.text(path)[:README_CHARS] if path else "(there is no README)"


def _overview_prompt(project: Project, areas: list[Area]) -> str:
    users = project.users
    return (
        "Write the first lesson for someone new: what this project is for, who uses it, the big parts, "
        "and how they work together. End with the order in which to learn the parts.\n\n<material>\n"
        + json.dumps(
            {
                "project": project.repo.name,
                "parts_in_learning_order": [
                    {"name": a.name, "file_count": len(a.files), "main_files": _contents(project, a.files[:OVERVIEW_FILES])} for a in areas
                ],
                "most_used_files": [p for p, _ in users.most_common(8) if p in project.imports],
                "readme": _readme(project),
            },
            indent=1,
        )
        + "\n</material>"
    )


def _contents(project: Project, paths: Iterable[str]) -> dict[str, list[str]]:
    return {path: [s.name for s in project.symbols[path][:OVERVIEW_SYMBOLS]] for path in paths}


def _area_prompt(project: Project, area: Area) -> str:
    users = project.users
    outline = [
        {
            "path": path,
            "used_by_file_count": users[path],
            "uses": sorted(project.imports[path])[:8],
            "contains": [f"{s.kind} {s.name}" for s in project.symbols[path][:SYMBOLS_PER_FILE]],
        }
        for path in area.files[:OUTLINED_FILES]
    ]
    quotes = "\n\n".join(f"FILE {p}\n{_excerpt(project, p)}" for p in _richest(project, area))
    others = list(area.files[OUTLINED_FILES : OUTLINED_FILES + LISTED_FILES])
    return (
        f"Write a lesson about the part of {project.repo.name} called {area.name!r}. Explain the job it does, "
        "its main pieces, how they work together, and what to be careful about when changing it.\n\n<material>\n"
        f"{json.dumps(outline, indent=0)}\nOther files: {others}\n\n{quotes}\n</material>"
    )


def _richest(project: Project, area: Area) -> list[str]:
    """Quote the files that others use most and that contain real code."""
    users = project.users
    ranked = sorted(area.files, key=lambda p: (len(project.symbols[p]) > 0, users[p], len(project.symbols[p])), reverse=True)
    return ranked[:QUOTED_FILES]


def _excerpt(project: Project, path: str) -> str:
    """Start at the first function or class, where the imports are over."""
    lines = project.text(path).splitlines()
    first = min((s.start_line for s in project.symbols[path]), default=1)
    return "\n".join(lines[first - 1 :])[:QUOTED_CHARS]
