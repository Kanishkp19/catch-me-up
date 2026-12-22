"""Downloads public GitHub repos safely. Nothing inside a repo is ever run."""
import os
import re
import subprocess
import time
from dataclasses import dataclass
from pathlib import Path

MAX_REPO_BYTES = 200 * 1024 * 1024
CLONE_TIMEOUT_SECONDS = 300
COMMAND_TIMEOUT_SECONDS = 120
POLL_SECONDS = 0.5

_REPO_URL = re.compile(
    r"https://github\.com/([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))/([A-Za-z0-9._-]{1,100}?)(?:\.git)?/?"
)
_SAFE_CONFIG = {
    "core.hooksPath": "/dev/null",
    "core.symlinks": "false",  # links become plain text files, so none can point outside the repo
    "core.quotePath": "false",
    "protocol.allow": "never",
    "protocol.https.allow": "always",
    "pack.threads": "1",  # free hosting has 512 MB of memory
    "pack.windowMemory": "64m",
}


class RepoError(Exception):
    """A problem we can explain to the user."""


@dataclass(frozen=True)
class RepoName:
    owner: str
    name: str

    @property
    def url(self) -> str:
        return f"https://github.com/{self.owner}/{self.name}"


def parse_repo_url(url: str) -> RepoName:
    """Accept only github.com repo addresses, so nobody can aim us at another server."""
    match = _REPO_URL.fullmatch(url.strip())
    if not match or match[2] in {".", ".."}:
        raise RepoError("Enter a GitHub address like https://github.com/owner/project")
    return RepoName(match[1], match[2])


def _command(*args: str) -> list[str]:
    config = [part for key, value in _SAFE_CONFIG.items() for part in ("-c", f"{key}={value}")]
    return ["git", *config, *args]


def _environment() -> dict[str, str]:
    return {
        "PATH": os.environ.get("PATH", ""),
        "HOME": "/nonexistent",
        "GIT_CONFIG_NOSYSTEM": "1",
        "GIT_CONFIG_GLOBAL": "/dev/null",
        "GIT_TERMINAL_PROMPT": "0",
        "GIT_LFS_SKIP_SMUDGE": "1",
    }


def run_git(repo: Path, *args: str) -> str:
    """Run a git command in a downloaded repo and return its output."""
    try:
        result = subprocess.run(
            _command("-C", str(repo), *args),
            env=_environment(),
            capture_output=True,
            timeout=COMMAND_TIMEOUT_SECONDS,
            check=True,
        )
    except subprocess.TimeoutExpired as err:
        raise RepoError("Reading this repo took too long") from err
    except subprocess.CalledProcessError as err:
        detail = err.stderr.decode(errors="replace").strip()[-300:]
        raise RepoError(f"Git could not read this repo: {detail}") from err
    return result.stdout.decode(errors="replace")


def _folder_bytes(folder: Path) -> int:
    total = 0
    for root, _dirs, names in os.walk(folder):
        for name in names:
            try:
                total += os.lstat(os.path.join(root, name)).st_size
            except FileNotFoundError:
                continue  # git moves temporary files while it downloads
    return total


def clone(repo: RepoName, target: Path) -> None:
    """Download the newest files and the full history, without old file contents."""
    log = target.with_suffix(".log")
    with log.open("wb") as errors:
        process = subprocess.Popen(
            _command(
                "clone", "--quiet", "--filter=blob:none", "--single-branch", "--no-tags",
                f"{repo.url}.git", str(target),
            ),
            env=_environment(), stdout=subprocess.DEVNULL, stderr=errors,
        )
        try:
            _wait_within_limits(process, target)
        finally:
            if process.poll() is None:
                process.kill()
                process.wait()
    if process.returncode != 0:
        raise RepoError("Could not download this repo. Check that it exists and is public.")


def _wait_within_limits(process: subprocess.Popen, target: Path) -> None:
    deadline = time.monotonic() + CLONE_TIMEOUT_SECONDS
    while process.poll() is None:
        if time.monotonic() > deadline:
            raise RepoError("Downloading this repo took too long")
        if _folder_bytes(target) > MAX_REPO_BYTES:
            raise RepoError(f"This repo is larger than {MAX_REPO_BYTES // 1024 // 1024} MB")
        time.sleep(POLL_SECONDS)
