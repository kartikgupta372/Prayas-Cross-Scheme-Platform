from datetime import datetime, timedelta, timezone
from enum import Enum
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel

from app.config import settings


class Role(str, Enum):
    PLATFORM_ADMIN = "platform_admin"
    CENTRAL_ANALYST = "central_analyst"
    STATE_DATA_CONTRIB = "state_data_contributor"
    STATE_ANALYST = "state_analyst"
    DISTRICT_VIEWER = "district_viewer"


class UserContext(BaseModel):
    user_id: str
    username: str
    role: Role
    state_code: str | None = None
    lgd_code: str | None = None
    is_demo: bool = False


security = HTTPBearer(auto_error=False)


def create_access_token(user: UserContext) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user.user_id,
        "username": user.username,
        "role": user.role.value,
        "state_code": user.state_code,
        "lgd_code": user.lgd_code,
        "is_demo": user.is_demo,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=settings.jwt_expire_minutes)).timestamp()),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(security)],
) -> UserContext:
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
        )
    try:
        payload = jwt.decode(
            credentials.credentials,
            settings.jwt_secret,
            algorithms=[settings.jwt_algorithm],
        )
        return UserContext(
            user_id=str(payload["sub"]),
            username=str(payload["username"]),
            role=Role(payload["role"]),
            state_code=payload.get("state_code"),
            lgd_code=payload.get("lgd_code"),
            is_demo=bool(payload.get("is_demo", False)),
        )
    except (jwt.PyJWTError, KeyError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        ) from exc


def enforce_geo_scope(user: UserContext, requested_state_code: str | None, requested_lgd_code: str | None) -> tuple[str | None, str | None]:
    """Enforce server-side geographic scope based on authenticated role."""
    if user.role in (Role.PLATFORM_ADMIN, Role.CENTRAL_ANALYST):
        return requested_state_code, requested_lgd_code

    if user.role in (Role.STATE_ANALYST, Role.STATE_DATA_CONTRIB):
        if not user.state_code:
            raise HTTPException(status_code=403, detail="User has no assigned state scope")
        if requested_state_code and requested_state_code != user.state_code:
            raise HTTPException(status_code=403, detail="Forbidden: cross-state access denied")
        return user.state_code, requested_lgd_code

    if user.role == Role.DISTRICT_VIEWER:
        if not user.lgd_code:
            raise HTTPException(status_code=403, detail="User has no assigned district scope")
        if requested_lgd_code and requested_lgd_code != user.lgd_code:
            raise HTTPException(status_code=403, detail="Forbidden: cross-district access denied")
        return user.state_code, user.lgd_code

    raise HTTPException(status_code=403, detail="Unknown role")

