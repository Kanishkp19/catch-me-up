import pytest

from app.db import get_pool


@pytest.fixture(scope="session", autouse=True)
def close_pool():
    yield
    if get_pool.cache_info().currsize:
        get_pool().close()
