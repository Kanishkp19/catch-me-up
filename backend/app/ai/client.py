"""Asks Groq's free models for structured answers, within their limits."""
import hashlib
import json
import logging
import re
import time
from typing import TypeVar

import httpx2
from psycopg.types.json import Jsonb
from pydantic import BaseModel, ValidationError

from app.config import get_settings
from app.db import get_pool

logger = logging.getLogger(__name__)

API_URL = "https://api.groq.com/openai/v1/chat/completions"
# Each model has its own free allowance, so a busy one hands over to the next.
MODELS = ("openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b")
REASONING_EFFORT = {"openai/gpt-oss-120b": "low", "openai/gpt-oss-20b": "low", "qwen/qwen3.8-27b": "none"}
MAX_ANSWER_TOKENS = 3000
# The allowance is 8,000 tokens a minute, question and answer together.
MAX_PROMPT_CHARS = 15000
REQUEST_TIMEOUT_SECONDS = 60
# Jira gives up after 25 seconds, so a waiting person gets two quick tries.
QUICK_TIMEOUT_SECONDS = 10
QUICK_MODELS = MODELS[:2]
LONGEST_WAIT_SECONDS = 75
MAX_ROUNDS = 4
DEFAULT_WAIT_SECONDS = 20.0

# Paired stars around words, but not code such as **options.
_BOLD = re.compile(r"\*\*(\S(?:[^*\n]*\S)?)\*\*(?!\w)")

Answer = TypeVar("Answer", bound=BaseModel)


class AiBusy(Exception):
    """The free allowance is used up for now."""


def ask(system: str, prompt: str, answer_type: type[Answer], patient: bool = True) -> Answer:
    """Return a checked answer. The same question is only ever paid for once.

    @param patient: wait for the per-minute allowance; turn off while a person is waiting.
    """
    prompt = prompt[:MAX_PROMPT_CHARS]
    key = hashlib.sha256(
        json.dumps([system, prompt, answer_type.model_json_schema()]).encode()
    ).hexdigest()
    with get_pool().connection() as connection:
        saved = connection.execute("SELECT answer FROM ai_answers WHERE cache_key = %s", (key,)).fetchone()
    if saved:
        return answer_type.model_validate(saved["answer"])

    answer = _ask_models(system, prompt, answer_type, patient)
    with get_pool().connection() as connection:
        connection.execute(
            "INSERT INTO ai_answers (cache_key, answer) VALUES (%s, %s) ON CONFLICT DO NOTHING",
            (key, Jsonb(answer.model_dump())),
        )
    return answer


def _ask_models(system: str, prompt: str, answer_type: type[Answer], patient: bool) -> Answer:
    for _ in range(MAX_ROUNDS if patient else 1):
        waits = []
        for model in MODELS if patient else QUICK_MODELS:
            try:
                response = _send(model, system, prompt, answer_type, patient)
                if response.status_code == httpx2.codes.TOO_MANY_REQUESTS:
                    waits.append(float(response.headers.get("retry-after", DEFAULT_WAIT_SECONDS)))
                    continue
                response.raise_for_status()
                content = response.json()["choices"][0]["message"]["content"]
                return answer_type.model_validate(_tidy(json.loads(content)))
            except (httpx2.HTTPError, ValidationError, KeyError, ValueError) as err:
                logger.warning("%s failed: %s", model, type(err).__name__)
                waits.append(DEFAULT_WAIT_SECONDS)
        shortest = min(waits)
        if not patient or shortest > LONGEST_WAIT_SECONDS:
            break
        time.sleep(shortest + 1)
    raise AiBusy("The free AI allowance is used up for now. Please try again later.")


def _tidy(value: object) -> object:
    """Fix line breaks written as two characters, and drop Markdown code marks."""
    if isinstance(value, str):
        return _BOLD.sub(r"\1", value.replace("\\n", "\n").replace("`", ""))
    if isinstance(value, list):
        return [_tidy(item) for item in value]
    if isinstance(value, dict):
        return {key: _tidy(item) for key, item in value.items()}
    return value


def _send(
    model: str, system: str, prompt: str, answer_type: type[BaseModel], patient: bool
) -> httpx2.Response:
    return httpx2.post(
        API_URL,
        headers={"Authorization": f"Bearer {get_settings().groq_api_key}"},
        timeout=REQUEST_TIMEOUT_SECONDS if patient else QUICK_TIMEOUT_SECONDS,
        json={
            "model": model,
            "max_completion_tokens": MAX_ANSWER_TOKENS,
            "reasoning_effort": REASONING_EFFORT[model],
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": prompt},
            ],
            "response_format": {
                "type": "json_schema",
                "json_schema": {
                    "name": answer_type.__name__,
                    "strict": True,
                    "schema": answer_type.model_json_schema(),
                },
            },
        },
    )
