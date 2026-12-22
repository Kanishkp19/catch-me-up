"""Finds functions and classes, with line numbers, in a source file."""
import logging
from dataclasses import dataclass

import tree_sitter_language_pack as parsers

from app.ingest.files import STRUCTURED_LANGUAGES, SourceFile

logger = logging.getLogger(__name__)

PARSE_TIMEOUT_MS = 5000


@dataclass(frozen=True)
class Symbol:
    name: str
    kind: str
    start_line: int
    end_line: int


def find_symbols(file: SourceFile) -> list[Symbol]:
    """Return the file's functions and classes. Unknown languages and broken files give none."""
    if file.language not in STRUCTURED_LANGUAGES:
        return []
    config = parsers.ProcessConfig(language=file.language, parse_timeout_ms=PARSE_TIMEOUT_MS)
    try:
        items = parsers.process(file.text, config).structure
    except parsers.Error as err:
        logger.warning("Could not parse %s: %s", file.path, err)
        return []
    return [symbol for item in items for symbol in _flatten(item, "")]


def _flatten(item: parsers.StructureItem, parent: str) -> list[Symbol]:
    if not item.name:
        return []
    name = f"{parent}.{item.name}" if parent else item.name
    kind = str(item.kind).rsplit(".", 1)[-1].lower()
    nested = [symbol for child in item.children for symbol in _flatten(child, name)]
    if kind == "module":
        return nested
    return [Symbol(name, kind, item.span.start_line + 1, item.span.end_line + 1), *nested]
