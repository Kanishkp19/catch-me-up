"""Reading a repo: addresses, files, symbols and import links."""
import subprocess

import pytest

from app.ingest import files as files_module
from app.ingest.files import SourceFile, list_files, read_files
from app.ingest.git import RepoError, RepoName, parse_repo_url
from app.ingest.imports import ImportResolver
from app.ingest.structure import find_symbols


@pytest.mark.parametrize(
    "url", ["https://github.com/pallets/flask", "https://github.com/pallets/flask.git", " https://github.com/pallets/flask/ "]
)
def test_should_accept_github_addresses(url):
    assert parse_repo_url(url) == RepoName("pallets", "flask")


@pytest.mark.parametrize(
    "url",
    [
        "http://github.com/a/b", "https://github.com.evil.com/a/b", "https://evil.com/a/b",
        "https://user@github.com/a/b", "https://github.com/a/..", "https://github.com/a/b/tree/main",
        "file:///etc/passwd", "--upload-pack=x", "https://github.com/a/b\nhttps://evil.com",
    ],
)
def test_should_refuse_anything_else(url):
    with pytest.raises(RepoError):
        parse_repo_url(url)


@pytest.fixture
def repo(tmp_path):
    contents = {
        "app/main.py": b"x = 1\n", "tests/test_main.py": b"y = 1\n", "package-lock.json": b"{}",
        "node_modules/a/index.js": b"a", "logo.png": b"\x89PNG\0\0", "README.md": b"# Hi\n",
    }
    for path, data in contents.items():
        (tmp_path / path).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / path).write_bytes(data)
    (tmp_path / "secret").symlink_to("/etc/passwd")
    subprocess.run(["git", "init", "-q"], cwd=tmp_path, check=True)
    subprocess.run(["git", "add", "-A", "-f"], cwd=tmp_path, check=True)
    return tmp_path


def test_should_account_for_every_file(repo):
    listed = list_files(repo)
    read = [file.path for file in read_files(repo, listed)]
    assert set(read) == {"app/main.py", "tests/test_main.py", "README.md"}
    assert listed.skipped == {
        "lockfile": 1, "generated or third-party file": 1, "link or submodule": 1, "binary file": 1,
    }


def test_should_keep_code_first_and_report_the_limit(repo, monkeypatch):
    monkeypatch.setattr(files_module, "MAX_FILES", 2)
    listed = list_files(repo)
    assert listed.paths == ["README.md", "app/main.py"]
    assert listed.skipped["over the 2-file limit"] == 1


def test_should_find_symbols_with_human_line_numbers():
    text = "import os\n\nclass Shop:\n    def pay(self):\n        return 1\n"
    found = {(s.name, s.start_line, s.end_line) for s in find_symbols(SourceFile("a.py", "python", text))}
    assert found == {("Shop", 3, 5), ("Shop.pay", 4, 5)}


def test_should_return_no_symbols_for_unknown_languages():
    assert find_symbols(SourceFile("notes.txt", None, "hello")) == []


@pytest.mark.parametrize(
    ("path", "language", "text", "expected"),
    [
        ("src/shop/cart.py", "python", "from shop.db import save\nimport os", {"src/shop/db.py"}),
        ("src/shop/cart.py", "python", "from . import db, tax", {"src/shop/db.py", "src/shop/tax.py"}),
        ("src/shop/cart.py", "python", "from shop import (\n  db,\n  tax,\n)", {"src/shop/db.py", "src/shop/tax.py"}),
        ("src/shop/cart.py", "python", "from shop import Thing", {"src/shop/__init__.py"}),
        ("web/a.ts", "typescript", "import x from './b.js';\nexport * from './lib'", {"web/b.ts", "web/lib/index.ts"}),
        ("tests/test_cart.py", "python", "import shop", {"src/shop/__init__.py"}),
        ("web/a.ts", "typescript", "import React from 'react'", set()),
        ("j/x/A.java", "java", "import x.B;", {"j/x/B.java"}),
        ("cmd/main.go", "go", 'import (\n "fmt"\n "github.com/me/shop/pkg/tax"\n)', {"pkg/tax/tax.go"}),
    ],
)
def test_should_link_imports_to_files(path, language, text, expected):
    paths = [
        "tests/fixtures/shop.py", "src/shop/__init__.py", "src/shop/cart.py", "src/shop/db.py", "src/shop/tax.py", "web/a.ts",
        "web/b.ts", "web/lib/index.ts", "j/x/A.java", "j/x/B.java", "cmd/main.go",
        "pkg/tax/tax.go", "pkg/tax/tax_test.go",
    ]
    assert ImportResolver(paths).resolve(SourceFile(path, language, text)) == expected
