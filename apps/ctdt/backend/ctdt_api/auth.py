"""Keycloak OIDC RS256 JWT verification for CTDT backend (matches Moodle K6_ISSUER / K6_BACKCHANNEL)."""

from dataclasses import dataclass
import os
from typing import List, Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import jwt
from jwt import PyJWKClient

security = HTTPBearer(auto_error=False)
_jwk_client: Optional[PyJWKClient] = None


def _get_backchannel_base() -> str:
    backchannel = os.getenv("K6_BACKCHANNEL", "").strip().rstrip("/")
    if backchannel:
        return backchannel
    internal_url = os.getenv("KEYCLOAK_INTERNAL_URL", "http://keycloak:8080").rstrip("/")
    realm = os.getenv("KEYCLOAK_REALM", "k6-lab")
    return f"{internal_url}/realms/{realm}"


def _get_expected_issuer() -> str:
    issuer = os.getenv("K6_ISSUER", "").strip().rstrip("/")
    if issuer:
        return issuer
    public_url = os.getenv("KEYCLOAK_PUBLIC_URL", "http://localhost:8080").rstrip("/")
    realm = os.getenv("KEYCLOAK_REALM", "k6-lab")
    return f"{public_url}/realms/{realm}"


def get_jwk_client() -> PyJWKClient:
    global _jwk_client
    if _jwk_client is None:
        jwks_url = f"{_get_backchannel_base()}/protocol/openid-connect/certs"
        _jwk_client = PyJWKClient(jwks_url, cache_keys=True, lifespan=300)
    return _jwk_client


@dataclass
class AuthContext:
    subject: str
    full_name: str
    roles: List[str]
    khoa: Optional[str]
    token: str


def _extract_department(payload: dict) -> Optional[str]:
    khoa = payload.get("khoa")
    if isinstance(khoa, str) and khoa.strip():
        return khoa.strip()
    groups = payload.get("groups") or []
    if isinstance(groups, list):
        for group in groups:
            if isinstance(group, str) and group.startswith("/KHOA_"):
                return group.removeprefix("/KHOA_")
    return None


def verify_bearer_token(raw_token: str) -> AuthContext:
    try:
        signing_key = get_jwk_client().get_signing_key_from_jwt(raw_token)
        payload = jwt.decode(
            raw_token,
            signing_key.key,
            algorithms=["RS256"],
            issuer=_get_expected_issuer(),
            options={"verify_aud": False},
        )
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token expired, please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or unverified Bearer token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    subject = payload.get("preferred_username")
    if not subject:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token missing preferred_username claim.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    full_name = payload.get("name") or payload.get("given_name") or subject
    roles = payload.get("realm_access", {}).get("roles", [])
    return AuthContext(
        subject=subject,
        full_name=str(full_name),
        roles=list(roles) if isinstance(roles, list) else [],
        khoa=_extract_department(payload),
        token=raw_token,
    )


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
) -> AuthContext:
    if credentials is None or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Bearer authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return verify_bearer_token(credentials.credentials)
