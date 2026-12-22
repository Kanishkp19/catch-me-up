"""Finds changes that are safe to ignore, always with a reason."""
import re

from tree_sitter_language_pack import detect_language_from_path

from app.changes.history import Change
from app.ingest.files import STRUCTURED_LANGUAGES
from app.ingest.paths import noise_reason

UNDONE = "added, then undone"
_BUMP = re.compile(
    r"^\W*(deps(\([^)]*\))?:|((build|chore)(\([^)]*\))?:\s*)?(bump|upgrade|update dependency|pre-commit\.ci)\b)", re.I
)
_FORMATTING = re.compile(r"^(style(\([^)]*\))?:|(run|apply) (black|ruff|prettier|gofmt|isort)\b)", re.I)
_BOT_MERGE = re.compile(r"^Merge pull request #\d+ from \S+/(dependabot|renovate)/")
_MINOR = re.compile(
    r"^(docs?|ci|test|tests|chore)(\([^)]*\))?:|\b(typos?|docstrings?|changelog|lint(ing)?|pyright|mypy|spelling)\b|\bfix ci\b|\b(bump|release (notes|version)|sponsors?|translations?)\b",
    re.I,
)
_REVERTED_SHA = re.compile(r"This reverts commit ([0-9a-f]{7,40})")


def find_noise(changes: list[Change]) -> dict[str, str]:
    """Return a reason for each ignorable change, keyed by commit."""
    reasons = _reverted_pairs(changes)
    for change in changes:
        if change.sha not in reasons and (reason := _own_reason(change)):
            reasons[change.sha] = reason
    return reasons


def is_minor(change: Change) -> bool:
    """Say whether the title describes upkeep, such as a typo fix, rather than new behaviour."""
    return bool(_MINOR.search(change.title))


def _own_reason(change: Change) -> str | None:
    if change.undone:
        return UNDONE
    if not change.files:
        return "no file changed"
    file_reasons = {noise_reason(path) for path in change.files}
    if None not in file_reasons:
        return "only lockfiles or generated files"
    is_update = _BUMP.match(change.title) or _BOT_MERGE.match(change.title)
    if is_update and not any(map(_is_code, change.files)):
        return "routine dependency update"
    if _FORMATTING.match(change.title):
        return "formatting only"
    return None


def _is_code(path: str) -> bool:
    return detect_language_from_path(path) in STRUCTURED_LANGUAGES


def _reverted_pairs(changes: list[Change]) -> dict[str, str]:
    """A change and its revert cancel out when both happened in the period."""
    reasons: dict[str, str] = {}
    # Oldest first, so that reverting a revert brings the original change back.
    for change in reversed(changes):
        match = _REVERTED_SHA.search(change.body)
        if not match:
            continue
        original = next((c for c in changes if c.sha.startswith(match[1])), None)
        if original is None or set(original.files) != set(change.files):
            continue
        for sha in _undone_by(original, changes) if original.sha in reasons else []:
            reasons.pop(sha, None)
        reasons[original.sha] = reasons[change.sha] = UNDONE
    return reasons


def _undone_by(change: Change, changes: list[Change]) -> list[str]:
    match = _REVERTED_SHA.search(change.body)
    return [c.sha for c in changes if match and c.sha.startswith(match[1])]
