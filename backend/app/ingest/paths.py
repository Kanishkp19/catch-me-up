"""Decides from a path alone whether a file is worth teaching."""
import re
from pathlib import PurePosixPath

_LOCKFILES = {
    "package-lock.json", "yarn.lock", "pnpm-lock.yaml", "npm-shrinkwrap.json", "bun.lock",
    "poetry.lock", "uv.lock", "pdm.lock", "pipfile.lock", "cargo.lock", "go.sum",
    "composer.lock", "gemfile.lock",
}
_GENERATED_FOLDERS = {
    "node_modules", "vendor", "dist", "third_party", "__snapshots__", ".next", ".yarn",
}
_GENERATED_NAME = re.compile(r"\.min\.(js|css)$|\.map$|_pb2(_grpc)?\.pyi?$|\.pb\.go$|\.snap$")
_TEST_PATH = re.compile(r"(^|/)(tests?|__tests__|spec)/|(^|/)test_[^/]+$|[._](test|spec)\.\w+$")


def noise_reason(path: str) -> str | None:
    """Return why a file can be ignored, or None when it matters."""
    parts = PurePosixPath(path.lower())
    if parts.name in _LOCKFILES:
        return "lockfile"
    if _GENERATED_FOLDERS.intersection(parts.parts[:-1]) or _GENERATED_NAME.search(parts.name):
        return "generated or third-party file"
    return None


def is_test(path: str) -> bool:
    return bool(_TEST_PATH.search(path.lower()))
