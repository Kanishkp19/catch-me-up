"""Verifies the signed token Atlassian Forge attaches to every call."""
import logging
from dataclasses import dataclass
from functools import lru_cache
from typing import Annotated, Any

import jwt
from fastapi import Depends, Header, HTTPException, status

from app.config import Settings, get_settings

logger = logging.getLogger(__name__)

FORGE_ISSUER = "forge/invocation-token"
SIGNING_ALGORITHM = "RS256"
BEARER_PREFIX = "Bearer "
ROVO_ACCOUNT = "rovo"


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


def get_claims(
    settings: Annotated[Settings, Depends(get_settings)],
    jwk_client: Annotated[jwt.PyJWKClient, Depends(get_jwk_client)],
    authorization: Annotated[str, Header()] = "",
) -> dict[str, Any]:
    """Return the claims of a verified Forge token, or answer 401."""
    if not authorization.startswith(BEARER_PREFIX):
        raise _unauthorized()
    token = authorization.removeprefix(BEARER_PREFIX)
    try:
        return jwt.decode(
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


def get_caller(claims: Annotated[dict[str, Any], Depends(get_claims)]) -> Caller:
    """Return the site and user, or answer 401."""
    cloud_id = (claims.get("context") or {}).get("cloudId")
    account_id = claims.get("principal")
    if not cloud_id or not account_id:
        logger.warning("Forge token has no site or user")
        raise _unauthorized()
    return Caller(cloud_id=cloud_id, account_id=account_id)


def get_site_caller(claims: Annotated[dict[str, Any], Depends(get_claims)]) -> Caller:
    """Return the caller for Rovo, whose token may name only the site.

    Such calls share one identity per site. They only ever see public-repo results.
    """
    cloud_id = (claims.get("context") or {}).get("cloudId")
    if not cloud_id:
        logger.warning("Forge token has no site")
        raise _unauthorized()
    return Caller(cloud_id=cloud_id, account_id=claims.get("principal") or ROVO_ACCOUNT)
