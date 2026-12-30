"""Server-side JWT authentication and role/geography scope enforcement.

Why:
    A role label in the frontend is never sufficient security (PRD Section 6).
    Every protected API request validates a signed JWT and enforces role and
    geographic scope on the server. Demo role switching is gated behind the
    ``allow_demo_role_switch`` config flag for local development only.
"""

from datetime import datetime, timedelta, timezone
from typing import Annotated

import jwt
from fastapi import Depends, Header, HTTPException, status
from pydantic import BaseModel

from app.config import get_settings

VALID_ROLES = {
    "platform_admin",
    "central_analyst",
    "state_data_contributor",
    "state_analyst",
    "district_viewer",
}


class Principal(BaseModel):
    """Authenticated caller identity with authoritative role and scope."""

    user_id: str
    full_name: str
    role: str
    assigned_state_code: str | None = None
    assigned_lgd_code: str | None = None
    is_demo: bool = False


def create_access_token(principal: Principal) -> str:
    """Sign a JWT containing the principal's identity, role, and scope."""
    settings = get_settings()
    expire = datetime.now(timezone.utc) + timedelta(
        minutes=settings.jwt_expire_minutes
    )
    payload = {
        "sub": principal.user_id,
        "name": principal.full_name,
        "role": principal.role,
        "state_code": principal.assigned_state_code,
        "lgd_code": principal.assigned_lgd_code,
        "is_demo": principal.is_demo,
        "exp": expire,
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> Principal:
    """Decode and validate a JWT access token."""
    settings = get_settings()
    try:
        payload = jwt.decode(
            token, settings.jwt_secret, algorithms=[settings.jwt_algorithm]
        )
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        ) from exc

    role = payload.get("role", "")
    if role not in VALID_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Unknown role '{role}'.",
        )

    return Principal(
        user_id=str(payload["sub"]),
        full_name=str(payload.get("name", payload["sub"])),
        role=role,
        assigned_state_code=payload.get("state_code"),
        assigned_lgd_code=payload.get("lgd_code"),
        is_demo=bool(payload.get("is_demo", False)),
    )


def get_current_principal(
    authorization: Annotated[str | None, Header()] = None,
) -> Principal:
    """Extract authenticated principal from the Authorization Bearer header."""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Bearer token.",
        )
    token = authorization.split(" ", 1)[1].strip()
    return decode_access_token(token)


def require_roles(*allowed_roles: str):
    """FastAPI dependency factory enforcing role-based access control."""

    def _checker(
        principal: Annotated[Principal, Depends(get_current_principal)],
    ) -> Principal:
        if principal.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    f"Role '{principal.role}' is not permitted for this action. "
                    f"Allowed roles: {sorted(allowed_roles)}."
                ),
            )
        return principal

    return _checker


def assert_geo_scope(
    principal: Principal,
    *,
    state_code: str | None = None,
    lgd_code: str | None = None,
) -> None:
    """Enforce server-side geographic scope boundaries."""
    if principal.role in {"platform_admin", "central_analyst"}:
        return

    if principal.role in {"state_data_contributor", "state_analyst"}:
        if state_code and principal.assigned_state_code != state_code:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    f"Role '{principal.role}' is restricted to state "
                    f"'{principal.assigned_state_code}', cannot access '{state_code}'."
                ),
            )
        return

    if principal.role == "district_viewer":
        if lgd_code and principal.assigned_lgd_code != lgd_code:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    f"District viewer is restricted to LGD '{principal.assigned_lgd_code}', "
                    f"cannot access '{lgd_code}'."
                ),
            )
