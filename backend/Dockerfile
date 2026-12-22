FROM python:3.13-slim
RUN apt-get update && apt-get install -y --no-install-recommends git && rm -rf /var/lib/apt/lists/*
COPY --from=ghcr.io/astral-sh/uv:0.9 /uv /usr/local/bin/uv
WORKDIR /srv
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY app ./app
RUN useradd --create-home app && chown -R app /srv
USER app
ENV PATH="/srv/.venv/bin:$PATH"
# Fetch the language parsers now, so the first visitor does not wait for them.
RUN python -c "import tree_sitter_language_pack as t; [t.process('', t.ProcessConfig(language=l)) for l in ('python','javascript','typescript','tsx','java','go')]"
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
