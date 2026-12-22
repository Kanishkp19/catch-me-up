"""Lists the readable files of a downloaded repo and explains what was skipped."""
from collections import Counter
from collections.abc import Iterator
from dataclasses import dataclass, field
from pathlib import Path

from tree_sitter_language_pack import detect_language_from_path

from app.ingest.git import run_git
from app.ingest.paths import is_test, noise_reason

MAX_FILES = 3000
MAX_FILE_BYTES = 400 * 1024
BINARY_CHECK_BYTES = 8192
STRUCTURED_LANGUAGES = {"python", "javascript", "typescript", "tsx", "java", "go"}


@dataclass(frozen=True)
class SourceFile:
    path: str
    language: str | None
    text: str


@dataclass
class FileList:
    paths: list[str] = field(default_factory=list)
    skipped: Counter[str] = field(default_factory=Counter)


def list_files(repo: Path) -> FileList:
    """Choose which files to read, most useful first in case we hit the limit."""
    result = FileList()
    for path in filter(None, run_git(repo, "ls-files", "-z").split("\0")):
        reason = noise_reason(path) or _unreadable_reason(repo / path)
        if reason:
            result.skipped[reason] += 1
        else:
            result.paths.append(path)
    result.paths.sort(key=_reading_order)
    over_limit = len(result.paths) - MAX_FILES
    if over_limit > 0:
        result.skipped[f"over the {MAX_FILES}-file limit"] = over_limit
        del result.paths[MAX_FILES:]
    return result


def _reading_order(path: str) -> tuple[bool, bool, bool, str]:
    """The main README, then code, then other files, then tests."""
    is_main_readme = "/" not in path and path.lower().startswith("readme")
    is_code = detect_language_from_path(path) in STRUCTURED_LANGUAGES
    return (not is_main_readme, is_test(path), not is_code, path)


def _unreadable_reason(file: Path) -> str | None:
    if file.is_symlink() or not file.is_file():
        return "link or submodule"
    if file.stat().st_size > MAX_FILE_BYTES:
        return "very large file"
    with file.open("rb") as content:
        return "binary file" if b"\0" in content.read(BINARY_CHECK_BYTES) else None


def read_files(repo: Path, files: FileList) -> Iterator[SourceFile]:
    """Yield files one at a time to keep memory low."""
    for path in files.paths:
        text = (repo / path).read_text(encoding="utf-8", errors="replace").replace("\0", "")
        yield SourceFile(path, detect_language_from_path(path), text)
