"""Reading, filtering, grouping and ranking changes, using a real git repo."""
import os
import subprocess
from datetime import UTC, datetime, timedelta

import pytest

from app.changes.groups import group_changes, rank_groups
from app.changes.history import read_history
from app.changes.noise import _MINOR, find_noise

START = datetime(2026, 12, 1, tzinfo=UTC)


class Repo:
    def __init__(self, path):
        self.path, self.day = path, 0
        self.git("init", "-q", "-b", "main")

    def git(self, *args):
        stamp = (START + timedelta(days=self.day)).isoformat()
        env = os.environ | {
            "GIT_AUTHOR_DATE": stamp, "GIT_COMMITTER_DATE": stamp, "GIT_CONFIG_GLOBAL": "/dev/null",
            "GIT_AUTHOR_NAME": "Asha", "GIT_AUTHOR_EMAIL": "a@example.com",
            "GIT_COMMITTER_NAME": "Asha", "GIT_COMMITTER_EMAIL": "a@example.com",
        }
        return subprocess.run(
            ["git", *args], cwd=self.path, env=env, check=True, capture_output=True, text=True
        ).stdout.strip()

    def commit(self, title, *paths):
        for path in paths:
            file = self.path / path
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_text(f"{title} {self.day}")
        self.git("add", "-A")
        self.git("commit", "-q", "--allow-empty", "-m", title)
        self.day += 1
        return self.git("rev-parse", "HEAD")


@pytest.fixture
def repo(tmp_path):
    return Repo(tmp_path)


def test_should_count_every_commit_once_across_merges(repo):
    repo.commit("start", "a.py")
    repo.git("checkout", "-q", "-b", "login")
    repo.commit("wip", "login.py")
    repo.commit("more wip", "login.py", "b.py")
    repo.git("checkout", "-q", "main")
    repo.commit("fix total (#7)", "a.py")
    repo.git("merge", "-q", "--no-ff", "login", "-m", "Merge pull request #8 from me/login\n\nSHOP-42 Google login")

    history = read_history(repo.path, None, None)
    merged = history.changes[0]
    assert (merged.title, merged.pull_request, merged.jira_keys) == ("SHOP-42 Google login", 8, {"SHOP-42"})
    assert set(merged.files) == {"login.py", "b.py"}
    assert merged.commit_count == 3
    assert history.changes[1].pull_request == 7
    assert history.total_commits == sum(c.commit_count for c in history.changes) == 5


def test_should_only_include_the_days_away(repo):
    for number in range(5):
        repo.commit(f"day {number}", "a.py")
    history = read_history(repo.path, START + timedelta(days=1), START + timedelta(days=3))
    assert [c.title for c in history.changes] == ["day 2", "day 1"]


def test_should_handle_a_period_with_no_changes(repo):
    repo.commit("start", "a.py")
    later = START + timedelta(days=30)
    assert read_history(repo.path, later, None).changes == []
    assert read_history(repo.path, None, START - timedelta(days=1)).changes == []


def test_should_not_mistake_standards_for_jira_keys(repo):
    repo.commit("Use UTF-8 and SHA-256 for CVE-2024", "a.py")
    assert read_history(repo.path, None, None).changes[0].jira_keys == frozenset()


def test_should_explain_noise(repo):
    repo.commit("start", "a.py")
    repo.commit("refresh", "uv.lock")
    repo.commit("Bump django from 5 to 6", "requirements.txt")
    repo.commit("⬆ Bump actions/cache", ".github/workflows/ci.yml")
    repo.commit("⬆️ Bump ty to 2", "a.py")
    repo.commit("style: tidy", "a.py")
    repo.commit("empty")
    bad = repo.commit("try new cart", "cart.py")
    repo.git("revert", "--no-edit", bad)
    changes = read_history(repo.path, None, None).changes
    noise = find_noise(changes)
    named = {c.title: noise.get(c.sha) for c in changes}
    assert named == {
        "start": None,
        "refresh": "only lockfiles or generated files",
        "Bump django from 5 to 6": "routine dependency update",
        "⬆ Bump actions/cache": "routine dependency update",
        "⬆️ Bump ty to 2": None,
        "style: tidy": "formatting only",
        "empty": "no file changed",
        "try new cart": "added, then undone",
        'Revert "try new cart"': "added, then undone",
    }


def test_should_keep_a_change_that_was_restored(repo):
    repo.commit("start", "a.py")
    original = repo.commit("new cart", "cart.py")
    repo.git("revert", "--no-edit", original)
    repo.day += 1
    repo.git("revert", "--no-edit", "HEAD")
    changes = read_history(repo.path, None, None).changes
    noise = find_noise(changes)
    assert original not in noise
    assert len(noise) == 2


def test_should_group_by_ticket_and_by_same_work(repo):
    repo.commit("SHOP-1 add login", "login.py")
    repo.commit("tune cart", "cart.py")
    repo.commit("tune cart again", "cart.py")
    repo.commit("SHOP-1 fix login", "session.py")
    groups = group_changes(read_history(repo.path, None, None).changes)
    assert [[c.title for c in g.changes] for g in groups] == [
        ["SHOP-1 add login", "SHOP-1 fix login"], ["tune cart", "tune cart again"],
    ]


def test_should_rank_a_typo_below_a_real_change_nearby(repo):
    repo.commit("change helper", "helper.py")
    repo.commit("Fix typo", "cart.py")
    groups = group_changes(read_history(repo.path, None, None).changes)
    ranked = rank_groups(groups, {"cart.py": ["helper.py"]}, ["cart.py"])
    assert [g.changes[0].title for g in ranked] == ["change helper", "Fix typo"]
    assert "looks like minor upkeep" in ranked[1].reasons


def test_should_hide_bot_merges(repo):
    repo.commit("start", "a.py")
    bot = repo.commit("Merge pull request #4 from me/dependabot/github_actions/x", ".github/workflows/ci.yml")
    assert find_noise(read_history(repo.path, None, None).changes) == {bot: "routine dependency update"}


def test_should_rank_the_readers_files_first_and_say_why(repo):
    repo.commit("rewrite docs", "docs.md")
    repo.commit("change helper", "helper.py")
    repo.commit("change cart", "cart.py")
    groups = group_changes(read_history(repo.path, None, None).changes)
    ranked = rank_groups(groups, {"cart.py": ["helper.py"]}, ["cart.py"])
    assert [(g.changes[0].title, g.reasons) for g in ranked] == [
        ("change cart", ["changes files you work with"]),
        ("change helper", ["changes code connected to your files"]),
        ("rewrite docs", []),
    ]


@pytest.mark.parametrize("title", ["🔖 Release version 0.168.4", "📝 Update release notes", "Remove an old sponsor"])
def test_should_treat_release_chores_as_minor(title):
    assert _MINOR.search(title)


def test_should_set_aside_files_that_came_and_went(repo):
    repo.commit("start", "a.py")
    repo.commit("Try quick buy", "quick.py")
    repo.commit("Add order key", "a.py", "quick.py")
    (repo.path / "quick.py").unlink()
    repo.commit("Remove quick buy")
    changes = read_history(repo.path, START + timedelta(hours=1), None).changes
    assert {c.title: c.files for c in changes}["Add order key"] == ("a.py",)
    noise = find_noise(changes)
    assert {c.title for c in changes if c.sha in noise} == {"Try quick buy", "Remove quick buy"}


def test_should_still_explain_the_removal_of_an_older_file(repo):
    repo.commit("start", "old.py", "a.py")
    (repo.path / "old.py").unlink()
    repo.commit("Remove old code")
    changes = read_history(repo.path, START + timedelta(hours=1), None).changes
    assert changes[0].files == ("old.py",)
    assert find_noise(changes) == {}
