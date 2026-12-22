"""Everything we know about one downloaded repo."""
import tempfile
from collections import Counter
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from pathlib import Path

from app.ingest.files import list_files, read_files
from app.ingest.git import RepoName, clone, run_git
from app.ingest.imports import ImportResolver
from app.ingest.structure import Symbol, find_symbols


@dataclass(frozen=True)
class Project:
    repo: RepoName
    folder: Path
    sha: str
    imports: dict[str, set[str]]
    symbols: dict[str, list[Symbol]]
    skipped: dict[str, int]

    @property
    def users(self) -> Counter[str]:
        """How many files use each file."""
        return Counter(path for used in self.imports.values() for path in used)

    def text(self, path: str) -> str:
        return (self.folder / path).read_text(encoding="utf-8", errors="replace").replace("\0", "")

    def link(self, path: str) -> str:
        return f"{self.repo.url}/blob/{self.sha}/{path}"


@contextmanager
def download(repo: RepoName) -> Iterator[Path]:
    """Download a repo into a folder that is deleted afterwards."""
    with tempfile.TemporaryDirectory(prefix="repo-") as folder:
        target = Path(folder) / "repo"
        clone(repo, target)
        yield target


def read_project(repo: RepoName, folder: Path) -> Project:
    files = list_files(folder)
    resolver = ImportResolver(files.paths)
    imports: dict[str, set[str]] = {}
    symbols: dict[str, list[Symbol]] = {}
    for file in read_files(folder, files):
        imports[file.path] = resolver.resolve(file)
        symbols[file.path] = find_symbols(file)
    sha = run_git(folder, "rev-parse", "HEAD").strip()
    return Project(repo, folder, sha, imports, symbols, dict(files.skipped))
