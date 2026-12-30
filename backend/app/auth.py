"""Server-side JWT authentication and role/geography scope enforcement.

Why:
    A role label in the frontend is never sufficient security (PRD Section 6).
    Every protected API request validates a signed JWT and enforces role and
    geographic scope on the server. Demo role switching is gated behind the
    ``allow_demo_role_switch`` config flag for local development only.
"""

from datetime import datetime, timedelta, timezone
from typing import Annotated
from collections.abc import Iterator

import jwt
from fastapi import Depends, Header, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.db import get_db
from app.models import DatasetPermission, User, Geography
from app.seed import is_demo_account
from app.services.audit import record_audit_event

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
            token, settings.jwt_secret, algorithms=[settings.jwt_algorithm],
            options={"require": ["sub", "exp", "role", "is_demo"]},
        )
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        ) from exc

    if payload["is_demo"] is not True or not settings.demo_enabled:
        raise HTTPException(status_code=401, detail="Demo session is unavailable.")
    return Principal(
        user_id=payload["sub"],
        full_name=payload["sub"],
        role=payload["role"],
        assigned_state_code=payload.get("state_code"),
        assigned_lgd_code=payload.get("lgd_code"),
        is_demo=True,
    )


def institutional_user_id(token: str, settings: Settings) -> str:
    """Only the configured issuer and subject mapping establish local identity."""
    try:
        claims = jwt.decode(
            token,
            settings.identity_key,
            algorithms=["RS256"],
            issuer=settings.identity_issuer,
            audience=settings.identity_audience,
            options={
                "require": ["iss", "aud", "sub", "exp"],
                "strict_aud": True,
            },
        )
    except (jwt.PyJWTError, ValueError, TypeError, OverflowError) as exc:
        raise HTTPException(status_code=401, detail="Invalid institutional token.") from exc
    user_id = settings.identity_subjects.get(claims["sub"])
    if not user_id:
        raise HTTPException(status_code=401, detail="Unmapped institutional account.")
    return user_id


def get_current_principal(
    db: Annotated[Session, Depends(get_db)],
    authorization: Annotated[str | None, Header()] = None,
) -> Iterator[Principal]:
    """Recheck the account and scope on every request, including admin routes."""
    user = None
    try:
        if not authorization or not authorization.lower().startswith("bearer "):
            raise HTTPException(status_code=401, detail="Missing Bearer token.")
        token = authorization[7:].strip()
        settings = get_settings()
        if settings.identity_key is not None:
            demo = None
            user_id = institutional_user_id(token, settings)
        else:
            demo = decode_access_token(token)
            user_id = demo.user_id
        user = db.get(User, user_id)
        if not user or not user.is_active or user.role not in VALID_ROLES:
            raise HTTPException(status_code=401, detail="Account unavailable.")
        if demo and (
            not is_demo_account(user)
            or user.role != demo.role
            or user.assigned_state_code != demo.assigned_state_code
            or user.assigned_lgd_code != demo.assigned_lgd_code
        ):
            raise HTTPException(status_code=401, detail="Session assignments changed. Sign in again.")
        principal = Principal(
            user_id=user.user_id,
            full_name=user.full_name,
            role=user.role,
            assigned_state_code=user.assigned_state_code,
            assigned_lgd_code=user.assigned_lgd_code,
            is_demo=demo is not None,
        )
        assert_geo_scope(principal)
        if user.role == "district_viewer":
            district = db.get(Geography, user.assigned_lgd_code)
            if not district or district.level != "DISTRICT" or district.state_code != user.assigned_state_code:
                raise HTTPException(status_code=403, detail="Invalid district assignment.")
        yield principal
    except HTTPException as exc:
        if exc.status_code in (401, 403):
            db.rollback()
            record_audit_event(
                db,
                actor_id=user.user_id if user else "anonymous",
                actor_role=user.role if user else "anonymous",
                action="ACCESS_DENIED",
                resource_type="api",
                outcome="DENIED",
                details={"status": exc.status_code},
            )
        raise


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
        if not principal.assigned_state_code:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No State/UT scope is assigned to this account.",
            )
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
        if not principal.assigned_lgd_code:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No district scope is assigned to this account.",
            )
        if state_code and state_code != principal.assigned_state_code:
            raise HTTPException(status_code=403, detail="State outside district assignment.")
        if lgd_code and principal.assigned_lgd_code != lgd_code:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    f"District viewer is restricted to LGD '{principal.assigned_lgd_code}', "
                    f"cannot access '{lgd_code}'."
                ),
            )


def require_dataset_permission(
    principal: Principal,
    db: Session,
    *,
    dataset_key: str,
    action: str,
) -> None:
    """Enforce explicit dataset grants; platform administrators are unrestricted."""
    if principal.role == "platform_admin":
        return
    if action not in {"read", "edit", "add"}:
        raise ValueError(f"Unsupported permission action: {action}")

    permission = (
        db.query(DatasetPermission)
        .filter(
            DatasetPermission.user_id == principal.user_id,
            DatasetPermission.dataset_key == dataset_key,
        )
        .first()
    )
    if permission and getattr(permission, f"can_{action}"):
        return

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail=f"Missing {action} permission for dataset '{dataset_key}'.",
    )
