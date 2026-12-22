"""The signed-token check is the only door into the backend."""
import time
from types import SimpleNamespace

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient

from app.auth import FORGE_ISSUER, get_jwk_client
from app.config import Settings, get_settings
from app.main import app

APP_ID = "ari:cloud:ecosystem::app/test"
KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
OTHER_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture
def client():
    signing_key = SimpleNamespace(key=KEY.public_key())
    app.dependency_overrides[get_settings] = lambda: Settings(forge_app_id=APP_ID)
    app.dependency_overrides[get_jwk_client] = lambda: SimpleNamespace(
        get_signing_key_from_jwt=lambda _token: signing_key
    )
    yield TestClient(app)
    app.dependency_overrides.clear()


def call(client, key=KEY, **changes):
    claims = {
        "aud": APP_ID,
        "iss": FORGE_ISSUER,
        "exp": time.time() + 60,
        "context": {"cloudId": "site-1"},
        "principal": "user-1",
    } | changes
    token = jwt.encode(claims, key, algorithm="RS256")
    return client.get("/me", headers={"Authorization": f"Bearer {token}"})


def test_should_return_site_and_user_for_a_valid_token(client):
    response = call(client)
    assert response.status_code == 200
    assert response.json() == {"cloudId": "site-1", "accountId": "user-1"}


@pytest.mark.parametrize(
    "changes",
    [
        {"exp": time.time() - 60},
        {"aud": "ari:cloud:ecosystem::app/other"},
        {"iss": "someone-else"},
        {"context": {}},
        {"principal": None},
    ],
)
def test_should_reject_wrong_claims(client, changes):
    assert call(client, **changes).status_code == 401


def test_should_reject_a_token_signed_by_someone_else(client):
    assert call(client, key=OTHER_KEY).status_code == 401


def test_should_reject_a_missing_token(client):
    assert client.get("/me").status_code == 401


def test_health_needs_no_token(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_should_let_rovo_in_with_a_site_but_not_without(client):
    def rovo(context):
        claims = {"aud": APP_ID, "iss": FORGE_ISSUER, "exp": time.time() + 60, "context": context}
        token = jwt.encode(claims, KEY, algorithm="RS256")
        return client.post("/rovo/teach", json={}, headers={"Authorization": f"Bearer {token}"}).status_code

    assert rovo({"cloudId": "site-1"}) == 200
    assert rovo({}) == 401
    assert client.post("/rovo/teach", json={}).status_code == 401


def test_public_pages_need_no_token(client):
    for path in ("/guide", "/privacy"):
        response = client.get(path)
        assert response.status_code == 200
        assert response.headers["content-type"].startswith("text/html")
        assert "<h1>Catch Me Up" in response.text
