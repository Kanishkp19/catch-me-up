"""Areas, lesson checks and reasons: the parts that keep the AI honest."""
from datetime import UTC, datetime
from pathlib import Path

import pytest

from app.ai.client import _tidy
from app.ai.voice import TONES, teacher
from app.changes.briefing import Explanations, _checked_quote
from app.changes.groups import Group
from app.changes.history import Change
from app.ingest.git import RepoName
from app.ingest.project import Project
from app.teach.areas import Area, find_areas
from app.teach.course import Lesson, _finish_lesson
from app.teach.task import TaskGuide, likely_files


def project(imports):
    symbols = {path: [] for path in imports}
    return Project(RepoName("me", "shop"), Path("."), "abc", {k: set(v) for k, v in imports.items()}, symbols, {})


def group(title, body=""):
    return Group([Change("a" * 40, datetime(2026, 1, 1, tzinfo=UTC), "Asha", title, body, ("a.py",), 1, None, frozenset())])


def test_should_put_every_code_file_in_exactly_one_area():
    paths = [f"shop/{folder}/f{n}.py" for folder in "abcdefghij" for n in range(3)]
    areas = find_areas(project({p: [] for p in [*paths, "tests/test_a.py", "docs/conf.py"]}))
    assert sorted(p for area in areas for p in area.files) == sorted(paths)
    assert len(areas) <= 6


def test_should_teach_building_blocks_before_their_users():
    names = {f"web/w{n}.py": ["core/c0.py"] for n in range(4)} | {f"core/c{n}.py": [] for n in range(4)}
    assert [area.name for area in find_areas(project(names))] == ["core", "web"]


def test_should_split_one_big_flat_folder():
    areas = find_areas(project({f"lib/f{n}.py": [] for n in range(20)}))
    assert [area.name for area in areas] == ["lib (part 1)", "lib (part 2)", "lib (part 3)"]


def test_should_drop_files_and_quiz_answers_the_ai_made_up():
    question = {"question": "q", "correct_answer": "right", "explanation": "e"}
    lesson = Lesson(
        title="t", opening="o", key_terms=[], try_it="",
        sections=[{"heading": "h", "body": "b", "files": ["real.py", "invented.py"]}],
        quiz=[question | {"wrong_answers": ["b", "c"]}, question | {"wrong_answers": ["right", "b"]}],
    )
    result = _finish_lesson(lesson, Area("x", ("real.py",)), project({"real.py": []}))
    assert [f["path"] for f in result["sections"][0]["files"]] == ["real.py"]
    assert len(result["quiz"]) == 1
    quiz = result["quiz"][0]
    assert quiz["options"][quiz["correct_option"]] == "right"
    assert sorted(quiz["options"]) == ["b", "c", "right"]


def test_should_keep_only_reasons_that_were_really_written():
    change = group("Add retry", "Payments were failing\nat night.")
    assert _checked_quote("payments were failing at night.", change)
    assert _checked_quote("Customers asked for it.", change) is None
    assert _checked_quote(None, change) is None


def test_should_use_a_known_tone_or_the_readers_own_words():
    assert TONES["funny"] in teacher("funny")
    assert "like a pirate" in teacher("like a pirate")


def test_should_repair_escaped_line_breaks():
    assert _tidy({"a": ["`one`\\ntwo"]}) == {"a": ["one\ntwo"]}


def test_should_remove_bold_marks_but_keep_code():
    assert _tidy("**connect** opens it, f(**a, **b)") == "connect opens it, f(**a, **b)"


@pytest.mark.parametrize("model", [Lesson, Explanations, TaskGuide])
def test_should_make_every_ai_field_required(model):
    schema = model.model_json_schema()
    for part in [schema, *schema["$defs"].values()]:
        assert part["additionalProperties"] is False
        assert set(part["required"]) == set(part["properties"])


def test_should_find_the_files_a_task_is_about():
    shop = project({"shop/cart.py": [], "shop/login.py": [], "tests/test_cart.py": []})
    assert likely_files(shop, "Carts lose their items")[0] == "shop/cart.py"


def test_should_offer_central_files_when_nothing_matches():
    shop = project({"shop/a.py": ["shop/b.py"], "shop/b.py": []})
    assert likely_files(shop, "zzzz") == ["shop/b.py"]


def test_should_not_accept_the_title_as_the_reason():
    change = Change("s1", datetime(2026, 12, 1, tzinfo=UTC), "Asha", "Fix `retry` limit (#4)", "", (), 1, 4, frozenset())
    assert _checked_quote("Fix retry limit", Group([change])) is None


def test_should_leave_the_title_out_of_the_reason():
    change = Change("s1", datetime(2026, 12, 1, tzinfo=UTC), "Asha", "Charge once", "People paid twice.", (), 1, None, frozenset())
    assert _checked_quote("Charge once\nPeople paid twice.", Group([change])) == "People paid twice."
