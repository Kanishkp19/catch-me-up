"""Verifies the signed token Atlassian Forge attaches to every call."""
import logging
from dataclasses import dataclass
from functools import lru_cache
from typing import Annotated

import jwt
from fastapi import Depends, Header, HTTPException, status

from app.config import Settings, get_settings

logger = logging.getLogger(__name__)

FORGE_ISSUER = "forge/invocation-token"
SIGNING_ALGORITHM = "RS256"
BEARER_PREFIX = "Bearer "


@dataclass(frozen=True)
class Caller:
    """Who is calling: an Atlassian site and the user on it."""

    cloud_id: str
    account_id: str


@lru_cache
def get_jwk_client() -> jwt.PyJWKClient:
    return jwt.PyJWKClient(get_settings().forge_jwks_url)


def _unauthorized() -> HTTPException:
    return HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid Forge token")


def get_caller(
    settings: Annotated[Settings, Depends(get_settings)],
    jwk_client: Annotated[jwt.PyJWKClient, Depends(get_jwk_client)],
    authorization: Annotated[str, Header()] = "",
) -> Caller:
    """Return the verified caller, or answer 401."""
    if not authorization.startswith(BEARER_PREFIX):
        raise _unauthorized()
    token = authorization.removeprefix(BEARER_PREFIX)
    try:
        claims = jwt.decode(
            token,
            jwk_client.get_signing_key_from_jwt(token).key,
            algorithms=[SIGNING_ALGORITHM],
            audience=settings.forge_app_id,
            issuer=FORGE_ISSUER,
            options={"require": ["exp", "aud", "iss"]},
        )
    except jwt.PyJWKClientConnectionError as err:
        logger.error("Could not load Atlassian signing keys: %s", err)
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "Cannot verify tokens right now"
        ) from err
    except jwt.PyJWTError as err:
        logger.warning("Rejected Forge token: %s", err)
        raise _unauthorized() from err

    cloud_id = (claims.get("context") or {}).get("cloudId")
    account_id = claims.get("principal")
    if not cloud_id or not account_id:
        logger.warning("Forge token has no site or user")
        raise _unauthorized()
    return Caller(cloud_id=cloud_id, account_id=account_id)
