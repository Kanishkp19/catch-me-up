"""PostgreSQL connection pool and tables."""
from functools import lru_cache

from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from app.config import get_settings

MAX_CONNECTIONS = 4
IDLE_SECONDS = 60

_SCHEMA = """
CREATE TABLE IF NOT EXISTS jobs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    cache_key text NOT NULL UNIQUE,
    kind text NOT NULL,
    params jsonb NOT NULL,
    status text NOT NULL DEFAULT 'queued',
    stage text NOT NULL DEFAULT 'Waiting to start',
    error text,
    result jsonb,
    attempts int NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS jobs_waiting ON jobs (created_at) WHERE status IN ('queued', 'running');
CREATE TABLE IF NOT EXISTS requests (
    cloud_id text NOT NULL,
    account_id text NOT NULL,
    job_id uuid NOT NULL REFERENCES jobs (id) ON DELETE CASCADE,
    lessons_done int[] NOT NULL DEFAULT '{}',
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (cloud_id, account_id, job_id)
);
CREATE TABLE IF NOT EXISTS ai_answers (
    cache_key text PRIMARY KEY,
    answer jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
"""


@lru_cache
def get_pool() -> ConnectionPool:
    """Open the shared pool. Idle connections close, so the free database can sleep."""
    return ConnectionPool(
        get_settings().database_url,
        min_size=0,
        max_size=MAX_CONNECTIONS,
        max_idle=IDLE_SECONDS,
        check=ConnectionPool.check_connection,
        # The pooled Neon address cannot keep prepared statements between requests.
        kwargs={"row_factory": dict_row, "prepare_threshold": None},
        open=True,
    )


def create_tables() -> None:
    with get_pool().connection() as connection:
        connection.execute(_SCHEMA)
