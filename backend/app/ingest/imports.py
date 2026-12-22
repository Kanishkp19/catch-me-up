"""Works out which files in a repo use which other files."""
import posixpath
import re
from collections import defaultdict

from app.ingest.files import SourceFile
from app.ingest.paths import is_test

# ponytail: patterns also match text in comments; harmless, since a match must name a real file.
_PYTHON = re.compile(
    r"^[ \t]*(?:from[ \t]+(\.*[\w.]*)[ \t]+import[ \t]+(\([^)]*\)|[^\n]+)|import[ \t]+([\w., \t]+))", re.M
)
_SCRIPT = re.compile(r"""(?:\bfrom|\bimport|\brequire\()\s*\(?\s*['"]([^'"\n]+)['"]""")
_JAVA = re.compile(r"^\s*import\s+(?:static\s+)?([\w.]+)", re.M)
_GO_BLOCK = re.compile(r'^import\s*(?:\(([^)]*)\)|[\w.]*\s*("[^"]+"))', re.M)
_QUOTED = re.compile(r'"([^"]+)"')
_SCRIPT_LANGUAGES = {"javascript", "typescript", "tsx"}
_SCRIPT_ENDINGS = ("", ".ts", ".tsx", ".js", ".jsx", ".mjs", "/index.ts", "/index.tsx", "/index.js")


class ImportResolver:
    """Knows every path in the repo, and turns import statements into paths."""

    def __init__(self, paths: list[str]) -> None:
        self._paths = set(paths)
        self._by_ending: dict[str, list[str]] = defaultdict(list)
        self._go_folders: dict[str, list[str]] = defaultdict(list)
        for path in paths:
            if path.endswith((".py", ".java")):
                parts = path.removesuffix("/__init__.py").rsplit(".", 1)[0].split("/")
                for start in range(len(parts)):
                    self._by_ending["/".join(parts[start:])].append(path)
            elif path.endswith(".go") and not is_test(path):
                self._go_folders[posixpath.dirname(path)].append(path)

    def resolve(self, file: SourceFile) -> set[str]:
        """Return the repo files this file imports."""
        if file.language == "python":
            found = self._python(file)
        elif file.language in _SCRIPT_LANGUAGES:
            found = self._script(file)
        elif file.language == "java":
            found = {p for name in _JAVA.findall(file.text) if (p := self._java(name, file.path))}
        elif file.language == "go":
            found = self._go(file)
        else:
            found = set()
        return found - {file.path}

    def _nearest(self, ending: str, importer: str) -> str | None:
        """Prefer real code over tests, then the longest folder path shared with the importer."""
        candidates = self._by_ending.get(ending, [])
        return max(
            candidates,
            key=lambda p: (not is_test(p), len(posixpath.commonprefix([p, importer])), -len(p)),
            default=None,
        )

    def _python(self, file: SourceFile) -> set[str]:
        found: set[str] = set()
        for source, names, plain in _PYTHON.findall(file.text):
            if plain:
                modules = [part.split()[0] for part in plain.split(",") if part.split()]
                found.update(p for m in modules if (p := self._python_module(m, file.path)))
                continue
            items = re.findall(r"(\w+)(?:\s+as\s+\w+)?", names.split("#")[0])
            joiner = "" if source.endswith(".") else "."
            submodules = [p for i in items if (p := self._python_module(f"{source}{joiner}{i}", file.path))]
            package = self._python_module(source, file.path)
            found.update(submodules or ([package] if package else []))
        return found

    def _python_module(self, module: str, importer: str) -> str | None:
        name = module.lstrip(".")
        dots = len(module) - len(name)
        if not dots:
            return self._nearest(name.replace(".", "/"), importer)
        folder = posixpath.dirname(importer)
        for _ in range(dots - 1):
            folder = posixpath.dirname(folder)
        base = posixpath.join(folder, name.replace(".", "/")).rstrip("/")
        return self._first(f"{base}.py", posixpath.join(base, "__init__.py"))

    def _script(self, file: SourceFile) -> set[str]:
        found = set()
        for name in _SCRIPT.findall(file.text):
            if name.startswith("."):
                bases = [posixpath.normpath(posixpath.join(posixpath.dirname(file.path), name))]
            elif name.startswith(("@/", "~/")):
                bases = [f"src/{name[2:]}", name[2:]]
            else:
                continue
            # TypeScript may write "./a.js" for a file that is really "./a.ts".
            bases += [base.rsplit(".", 1)[0] for base in bases if base.endswith((".js", ".jsx"))]
            path = self._first(*(base + ending for base in bases for ending in _SCRIPT_ENDINGS))
            if path:
                found.add(path)
        return found

    def _java(self, name: str, importer: str) -> str | None:
        path = name.replace(".", "/")
        return self._nearest(path, importer) or self._nearest(posixpath.dirname(path), importer)

    def _go(self, file: SourceFile) -> set[str]:
        found: set[str] = set()
        for block, single in _GO_BLOCK.findall(file.text):
            for name in _QUOTED.findall(block or single):
                parts = name.split("/")
                folders = ("/".join(parts[start:]) for start in range(1, len(parts)))
                match = next((folder for folder in folders if folder in self._go_folders), None)
                found.update(self._go_folders[match] if match else [])
        return found

    def _first(self, *options: str) -> str | None:
        return next((option for option in options if option in self._paths), None)
