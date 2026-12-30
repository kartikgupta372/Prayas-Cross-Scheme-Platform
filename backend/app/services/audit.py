"""Append-only audit logging helper.

Why:
    Governance requires traceability for authentication, data submissions,
    approvals, role/scope changes, and denied access events (Workflow Section 12).
"""

from sqlalchemy.orm import Session
from app.models import AuditEvent


def record_audit_event(
    db: Session,
    *,
    actor_id: str,
    actor_role: str,
    action: str,
    resource_type: str,
    resource_id: str | None = None,
    outcome: str = "SUCCESS",
    details: dict | None = None,
) -> AuditEvent:
    """Persist an append-only audit event inside the current transaction."""
    event = AuditEvent(
        actor_id=actor_id,
        actor_role=actor_role,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        outcome=outcome,
        details=details,
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return event

