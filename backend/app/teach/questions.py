"""Answers a reader's question from the lesson or briefing they have open."""
import json
from typing import Any

from pydantic import BaseModel, ConfigDict

from app.ai.client import ask
from app.ai.voice import teacher

MATERIAL_CHARS = 12000
_LINK_KEYS = {"url", "sha", "quiz", "allFiles", "others", "coverage"}
_NOT_FOUND = "I can't find that in this material, so I won't guess."


class Reply(BaseModel):
    model_config = ConfigDict(extra="forbid")
    found_in_material: bool
    answer: str


def answer_question(job: dict[str, Any], question: str) -> dict[str, Any]:
    """Answer only from what we already wrote and checked."""
    material = json.dumps(_words_only(_closest_parts(job["result"], question)))[:MATERIAL_CHARS]
    system = teacher(job["params"]["tone"]) + (
        "\nAnswer the reader's question in at most 150 words, using only the material. "
        "Set found_in_material to false if the material does not answer it."
    )
    reply = ask(system, f"<material>\n{material}\n</material>\n\nQuestion: {question}", Reply, patient=False)
    return {"found": reply.found_in_material, "answer": reply.answer if reply.found_in_material else _NOT_FOUND}


def _closest_parts(result: dict[str, Any], question: str) -> list[Any]:
    """Put the lessons or changes that share the most words with the question first."""
    words = {word for word in question.lower().split() if len(word) > 3}
    parts = result.get("lessons") or [result.get("story"), *result.get("changes", [result])]
    return sorted(filter(None, parts), key=lambda part: -sum(w in json.dumps(part).lower() for w in words))


def _words_only(value: Any) -> Any:
    if isinstance(value, dict):
        return {k: _words_only(v) for k, v in value.items() if k not in _LINK_KEYS}
    return [_words_only(v) for v in value] if isinstance(value, list) else value
