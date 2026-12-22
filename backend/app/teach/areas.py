"""Splits a codebase into a few teachable areas and puts them in learning order."""
import math
import posixpath
from collections import defaultdict
from dataclasses import dataclass

from tree_sitter_language_pack import detect_language_from_path

from app.ingest.files import STRUCTURED_LANGUAGES
from app.ingest.paths import is_test
from app.ingest.project import Project

MAX_AREAS = 6
MIN_FILES_TO_SPLIT = 6
FILES_PER_PART = 8
_SIDE_FOLDERS = {"docs", "docs_src", "doc", "examples", "example", "samples", "scripts", "benchmarks", "bench"}


@dataclass(frozen=True)
class Area:
    name: str
    files: tuple[str, ...]


def is_main_code(path: str) -> bool:
    """Say whether a file is part of the product, not its tests, docs or examples."""
    folders = path.lower().split("/")[:-1]
    return (
        detect_language_from_path(path) in STRUCTURED_LANGUAGES
        and not is_test(path)
        and not _SIDE_FOLDERS.intersection(folders)
    )


def find_areas(project: Project) -> list[Area]:
    """Every main code file lands in exactly one area. Building blocks come first."""
    code = [path for path in project.imports if is_main_code(path)]
    if not code:
        code = [path for path in project.imports if not is_test(path)]
    groups = _split(code, project)
    areas = sorted((Area(name, tuple(files)) for name, files in groups.items()), key=lambda a: _depth(a, project))
    room = MAX_AREAS - len(areas)
    result: list[Area] = []
    for area in areas:
        parts = _parts(area, project, room + 1)
        room -= len(parts) - 1
        result += parts
    return result


def _parts(area: Area, project: Project, most: int) -> list[Area]:
    """Cut a large flat folder into parts, from building blocks to the code that uses them."""
    count = min(math.ceil(len(area.files) / FILES_PER_PART), most)
    if count < 2:
        return [area]
    ordered = sorted(area.files, key=lambda p: _depth(Area(p, (p,)), project))
    size = math.ceil(len(ordered) / count)
    users = project.users
    return [
        Area(f"{area.name} (part {n + 1})", tuple(sorted(ordered[n * size : (n + 1) * size], key=lambda p: -users[p])))
        for n in range(count)
    ]


def _split(paths: list[str], project: Project) -> dict[str, list[str]]:
    groups = {"": paths} if paths else {}
    while len(groups) < MAX_AREAS:
        for name in sorted(groups, key=lambda n: len(groups[n]), reverse=True):
            parts = _by_subfolder(name, groups[name])
            if len(groups[name]) >= MIN_FILES_TO_SPLIT and _useful(name, parts):
                break
        else:
            break
        del groups[name]
        groups.update(_merge_small(name, parts, MAX_AREAS - len(groups)))
    return _name_groups(groups, project)


def _by_subfolder(folder: str, paths: list[str]) -> dict[str, list[str]]:
    parts: dict[str, list[str]] = defaultdict(list)
    base = folder.removesuffix("/*")
    for path in paths:
        rest = path[len(base) + 1 :] if base else path
        head, _, tail = rest.partition("/")
        parts[posixpath.join(base, head) if tail else f"{base}/*"].append(path)
    return parts


def _useful(name: str, parts: dict[str, list[str]]) -> bool:
    return list(parts) != [name]


def _merge_small(name: str, parts: dict[str, list[str]], room: int) -> dict[str, list[str]]:
    """Keep the biggest folders and join the rest, so we never exceed the limit."""
    if len(parts) <= room:
        return parts
    ranked = sorted(parts, key=lambda n: len(parts[n]), reverse=True)
    kept = {n: parts[n] for n in ranked[: max(room - 1, 0)]}
    rest = [path for n in ranked[max(room - 1, 0) :] for path in parts[n]]
    return kept | {f"{name.removesuffix('/*')}/*": rest + kept.pop(f"{name.removesuffix('/*')}/*", [])}


def _name_groups(groups: dict[str, list[str]], project: Project) -> dict[str, list[str]]:
    users = project.users
    return {
        (name.removesuffix("/*") or "Top-level files"): sorted(files, key=lambda p: (-users[p], p))
        for name, files in groups.items()
    }


def _depth(area: Area, project: Project) -> tuple[float, str]:
    """Areas that others rely on, and that rely on little themselves, are taught first."""
    own = set(area.files)
    needs = sum(1 for p in own for used in project.imports[p] if used not in own and is_main_code(used))
    needed_by = sum(
        1 for p, used in project.imports.items() if p not in own and is_main_code(p) for u in used if u in own
    )
    total = needs + needed_by
    return (needs / total if total else 1.0, area.name)
