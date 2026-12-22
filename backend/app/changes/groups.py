"""Joins related changes and ranks them for one reader."""
from collections import Counter, deque
from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from datetime import timedelta
from pathlib import PurePosixPath

from app.changes.history import Change
from app.changes.noise import is_minor
from app.ingest.paths import is_test

SAME_WORK_WINDOW = timedelta(days=3)
SAME_WORK_OVERLAP = 0.5
NEARBY_STEPS = 2
CENTRAL_FILE_USERS = 10
LARGE_CHANGE_FILES = 20

POINTS_YOUR_FILE = 10
POINTS_BY_DISTANCE = {1: 5, 2: 2}
POINTS_CENTRAL = 3
POINTS_SENSITIVE = 3
POINTS_LARGE = 2
POINTS_TICKET = 1
MINOR_DIVISOR = 4

_SENSITIVE_WORDS = {"migration", "migrations", "schema", "auth", "security", "api", "routes", "config", "settings"}
_CONFIG_FILES = {"dockerfile", "package.json", "pyproject.toml", "go.mod", "pom.xml", "requirements.txt", ".env.example"}


@dataclass
class Group:
    changes: list[Change]
    score: int = 0
    reasons: list[str] = field(default_factory=list)

    @property
    def files(self) -> set[str]:
        return {path for change in self.changes for path in change.files}

    @property
    def commit_count(self) -> int:
        return sum(change.commit_count for change in self.changes)


def group_changes(changes: Iterable[Change]) -> list[Group]:
    """Join changes that share a Jira key, or that one person made to the same files within days."""
    groups: list[Group] = []
    by_key: dict[str, Group] = {}
    recent: deque[tuple[Change, Group]] = deque()
    for change in sorted(changes, key=lambda c: c.date):
        while recent and change.date - recent[0][0].date > SAME_WORK_WINDOW:
            recent.popleft()
        group = next((by_key[key] for key in sorted(change.jira_keys) if key in by_key), None)
        if group is None and not change.jira_keys:
            group = next((g for other, g in recent if _same_work(change, other)), None)
        if group is None:
            group = Group([])
            groups.append(group)
        group.changes.append(change)
        by_key.update({key: group for key in change.jira_keys if key not in by_key})
        recent.append((change, group))
    return groups


def _same_work(one: Change, two: Change) -> bool:
    if one.author != two.author or two.jira_keys:
        return False
    first, second = set(one.files), set(two.files)
    return len(first & second) >= SAME_WORK_OVERLAP * len(first | second)


def distances(imports: Mapping[str, Iterable[str]], start: Iterable[str]) -> dict[str, int]:
    """Count import steps, in either direction, from the reader's files."""
    neighbours: dict[str, set[str]] = {}
    for user, used in imports.items():
        for path in used:
            neighbours.setdefault(user, set()).add(path)
            neighbours.setdefault(path, set()).add(user)
    found = dict.fromkeys(start, 0)
    waiting = deque(found)
    while waiting:
        path = waiting.popleft()
        if found[path] == NEARBY_STEPS:
            continue
        for other in neighbours.get(path, ()):
            if other not in found:
                found[other] = found[path] + 1
                waiting.append(other)
    return found


def rank_groups(
    groups: list[Group], imports: Mapping[str, Iterable[str]], reader_files: Iterable[str]
) -> list[Group]:
    """Score each group for this reader and return the most important first."""
    near = distances(imports, reader_files)
    users = Counter(path for used in imports.values() for path in used)
    for group in groups:
        signals = _signals(group, near, users)
        group.score = sum(points for points, _ in signals)
        group.reasons = [reason for _, reason in signals]
        if all(is_minor(change) for change in group.changes):
            group.score = group.score // MINOR_DIVISOR - 1  # below any real change with no signals
            group.reasons.append("looks like minor upkeep")
    return sorted(groups, key=lambda g: (g.score, g.changes[-1].date), reverse=True)


def _signals(group: Group, near: Mapping[str, int], users: Mapping[str, int]) -> list[tuple[int, str]]:
    files = {path for path in group.files if not is_test(path)}
    signals = []
    closest = min((near[path] for path in group.files if path in near), default=None)
    if closest == 0:
        signals.append((POINTS_YOUR_FILE, "changes files you work with"))
    elif closest is not None:
        signals.append((POINTS_BY_DISTANCE[closest], "changes code connected to your files"))
    if any(users[path] >= CENTRAL_FILE_USERS for path in files):
        signals.append((POINTS_CENTRAL, "changes a file many others depend on"))
    if any(_is_sensitive(path) for path in files):
        signals.append((POINTS_SENSITIVE, "changes an API, settings, security or data structure"))
    if len(files) >= LARGE_CHANGE_FILES:
        signals.append((POINTS_LARGE, "touches many files"))
    if any(change.jira_keys for change in group.changes):
        signals.append((POINTS_TICKET, "linked to a Jira task"))
    return signals


def _is_sensitive(path: str) -> bool:
    parts = PurePosixPath(path.lower())
    words = {*parts.parts[:-1], parts.stem}
    return parts.name in _CONFIG_FILES or bool(words & _SENSITIVE_WORDS)
