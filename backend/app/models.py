"""Relational data model for PRAYAS Scheme Intelligence (Phase 1 Foundation).

Why:
    Enforces data provenance, unit/denominator integrity, configurable saturation
    thresholds, zero-preassumption flexible storage (JSON payload columns for
    unmapped/optional fields), dataset versioning, approval workflows, and
    append-only audit logging.

How:
    Every core entity maps directly to System Specification Section 3. Nullable
    columns are deliberately kept nullable so missing source values remain NULL
    and are never silently coerced to zero.
"""

from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Geography(Base):
    """LGD-aligned geographic hierarchy node (national, state, district, block)."""

    __tablename__ = "geographies"

    lgd_code: Mapped[str] = mapped_column(String(32), primary_key=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    level: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    parent_lgd_code: Mapped[str | None] = mapped_column(
        String(32), ForeignKey("geographies.lgd_code"), nullable=True
    )
    state_code: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    extra_metadata: Mapped[dict | None] = mapped_column(JSON, nullable=True)


class Scheme(Base):
    """Government scheme metadata with configurable saturation threshold."""

    __tablename__ = "schemes"

    scheme_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    scheme_name: Mapped[str] = mapped_column(String(255), nullable=False)
    ministry: Mapped[str | None] = mapped_column(String(255), nullable=True)
    department: Mapped[str | None] = mapped_column(String(255), nullable=True)
    sector: Mapped[str | None] = mapped_column(String(128), nullable=True, index=True)
    objective: Mapped[str | None] = mapped_column(Text, nullable=True)
    benefit_type: Mapped[str | None] = mapped_column(String(128), nullable=True)
    target_population: Mapped[str | None] = mapped_column(String(255), nullable=True)
    eligibility_summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    beneficiary_unit: Mapped[str | None] = mapped_column(String(64), nullable=True)
    # Configurable per-scheme saturation threshold (PRD 1a/1b/1c; default 95.0%).
    saturation_threshold_pct: Mapped[float] = mapped_column(
        Float, default=95.0, nullable=False
    )
    status: Mapped[str] = mapped_column(String(32), default="ACTIVE", nullable=False)
    source_system: Mapped[str] = mapped_column(
        String(128), default="SYNTHETIC_SEED", nullable=False
    )
    extra_metadata: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )

    kpis: Mapped[list["SchemeKPI"]] = relationship(back_populates="scheme")


class KPI(Base):
    """Key Performance Indicator definition with explicit unit and denominator."""

    __tablename__ = "kpis"

    kpi_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    kpi_name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    category: Mapped[str | None] = mapped_column(String(64), nullable=True)
    unit: Mapped[str | None] = mapped_column(String(64), nullable=True)
    beneficiary_unit: Mapped[str | None] = mapped_column(String(64), nullable=True)
    numerator_definition: Mapped[str | None] = mapped_column(Text, nullable=True)
    denominator_definition: Mapped[str | None] = mapped_column(Text, nullable=True)
    direction: Mapped[str] = mapped_column(
        String(32), default="HIGHER_IS_BETTER", nullable=False
    )
    periodicity: Mapped[str | None] = mapped_column(String(32), nullable=True)
    # Optional per-KPI override for saturation threshold (falls back to scheme/config).
    saturation_threshold_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    extra_metadata: Mapped[dict | None] = mapped_column(JSON, nullable=True)


class SchemeKPI(Base):
    """Mapping between a Scheme and KPI, including benchmark weight and construct slot."""

    __tablename__ = "scheme_kpis"
    __table_args__ = (
        UniqueConstraint("scheme_id", "kpi_id", name="uq_scheme_kpi"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    scheme_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("schemes.scheme_id"), nullable=False, index=True
    )
    kpi_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("kpis.kpi_id"), nullable=False, index=True
    )
    construct_slot: Mapped[str | None] = mapped_column(String(128), nullable=True)
    weight: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)
    geography_level: Mapped[str | None] = mapped_column(String(32), nullable=True)
    target_definition: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_primary: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    scheme: Mapped["Scheme"] = relationship(back_populates="kpis")
    kpi: Mapped["KPI"] = relationship()


class Observation(Base):
    """Immutable, versioned metric observation.

    Missing numeric fields stay NULL (never coerced to 0). Any extra or
    unmapped source fields are preserved verbatim in ``extra_payload``.
    """

    __tablename__ = "observations"

    observation_id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
    )
    scheme_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("schemes.scheme_id"), nullable=False, index=True
    )
    kpi_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("kpis.kpi_id"), nullable=False, index=True
    )
    geography_lgd_code: Mapped[str] = mapped_column(
        String(32), ForeignKey("geographies.lgd_code"), nullable=False, index=True
    )
    period: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    periodicity: Mapped[str | None] = mapped_column(String(32), nullable=True)

    # Nullable so missing data stays missing.
    value: Mapped[float | None] = mapped_column(Float, nullable=True)
    numerator_value: Mapped[float | None] = mapped_column(Float, nullable=True)
    denominator_value: Mapped[float | None] = mapped_column(Float, nullable=True)
    unit: Mapped[str | None] = mapped_column(String(64), nullable=True)

    source_id: Mapped[str] = mapped_column(
        String(128), default="SYNTHETIC_SEED", nullable=False
    )
    dataset_version: Mapped[str] = mapped_column(
        String(64), default="v1.0", nullable=False, index=True
    )
    quality_status: Mapped[str] = mapped_column(
        String(32), default="VALID", nullable=False, index=True
    )
    quality_flags: Mapped[list | None] = mapped_column(JSON, nullable=True)
    extra_payload: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    received_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )


class DataSubmission(Base):
    """Staging record for flexible, governed data ingestion and approval."""

    __tablename__ = "data_submissions"

    submission_id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
    )
    source_id: Mapped[str] = mapped_column(String(128), nullable=False)
    dataset_version: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[str] = mapped_column(
        String(32), default="RECEIVED", nullable=False, index=True
    )
    row_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    valid_row_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    flagged_row_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    rejected_row_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    raw_payload: Mapped[list] = mapped_column(JSON, nullable=False)
    validation_report: Mapped[dict | None] = mapped_column(JSON, nullable=True)

    submitted_by: Mapped[str] = mapped_column(String(128), nullable=False)
    submitted_role: Mapped[str] = mapped_column(String(64), nullable=False)
    reviewed_by: Mapped[str | None] = mapped_column(String(128), nullable=True)
    review_notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )


class User(Base):
    """Server-side user account with role and optional geographic scope."""

    __tablename__ = "users"

    user_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    username: Mapped[str] = mapped_column(String(128), unique=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(200), nullable=False)
    role: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    assigned_state_code: Mapped[str | None] = mapped_column(String(32), nullable=True)
    assigned_lgd_code: Mapped[str | None] = mapped_column(String(32), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class DatasetPermission(Base):
    """Explicit per-user permissions for a named dataset."""

    __tablename__ = "dataset_permissions"
    __table_args__ = (
        UniqueConstraint("user_id", "dataset_key", name="uq_user_dataset_permission"),
    )

    permission_id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("users.user_id"), nullable=False, index=True
    )
    dataset_key: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    can_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    can_edit: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    can_add: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    changed_by: Mapped[str] = mapped_column(String(64), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )


class AuditEvent(Base):
    """Append-only audit trail for governance and security traceability."""

    __tablename__ = "audit_events"

    event_id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    actor_id: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    actor_role: Mapped[str] = mapped_column(String(64), nullable=False)
    action: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    resource_type: Mapped[str] = mapped_column(String(64), nullable=False)
    resource_id: Mapped[str | None] = mapped_column(String(128), nullable=True)
    outcome: Mapped[str] = mapped_column(String(32), default="SUCCESS", nullable=False)
    details: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False, index=True
    )
