"""Synthetic metadata registration. The preview is the immutable source of the final write."""
from datetime import datetime, timedelta, timezone
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import Principal, require_roles
from app.db import get_db
from app.models import AuditEvent, KPI, Scheme, SchemeKPI
from app.services.audit import record_audit_event

router = APIRouter(prefix="/admin/onboarding", tags=["Synthetic catalog"])
Admin = Annotated[Principal, Depends(require_roles("platform_admin"))]
Database = Annotated[Session, Depends(get_db)]
Code = Annotated[str, Field(pattern=r"^[A-Z][A-Z0-9_-]{2,63}$")]
Label = Annotated[str, Field(min_length=3, max_length=255)]
Definition = Annotated[str, Field(min_length=3, max_length=500)]
SOURCE = "SYNTHETIC_ONBOARDING"
PREVIEW_TTL = timedelta(minutes=15)


class CatalogDraft(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, strict=True)

    scheme_id: Code
    scheme_name: Label
    ministry: Label
    sector: str = Field(min_length=3, max_length=128)
    target_population: Label
    beneficiary_unit: Literal["household", "person", "farmer_family"]
    saturation_threshold_pct: float = Field(gt=0, le=100, allow_inf_nan=False)
    kpi_id: Code
    kpi_name: Label
    numerator_definition: Definition
    denominator_definition: Definition
    source_reference: Label
    dataset_version: str = Field(min_length=1, max_length=64, pattern=r"^[A-Za-z0-9][A-Za-z0-9._-]*$")

    @model_validator(mode="after")
    def distinct_populations(self):
        if self.numerator_definition.casefold() == self.denominator_definition.casefold():
            raise ValueError("Define covered and eligible populations separately.")
        return self


class Confirmation(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    preview_id: int = Field(gt=0)
    confirmed: bool


def check_available(db: Session, draft: CatalogDraft) -> None:
    for field, label, code, name, kind in (
        (Scheme.scheme_id, Scheme.scheme_name, draft.scheme_id, draft.scheme_name, "Scheme"),
        (KPI.kpi_id, KPI.kpi_name, draft.kpi_id, draft.kpi_name, "KPI"),
    ):
        if any(
            existing.upper() == code or title.strip().casefold() == name.casefold()
            for existing, title in db.query(field, label)
        ):
            raise HTTPException(status_code=409, detail=f"{kind} ID or name already exists.")


@router.post("/preview")
def preview(draft: CatalogDraft, principal: Admin, db: Database):
    check_available(db, draft)
    event = record_audit_event(
        db,
        actor_id=principal.user_id,
        actor_role=principal.role,
        action="SYNTHETIC_CATALOG_PREVIEWED",
        resource_type="scheme",
        resource_id=draft.scheme_id,
        details={"draft": draft.model_dump(), "source_system": SOURCE},
    )
    return {
        "preview_id": event.event_id,
        "draft": draft,
        "source_system": SOURCE,
        "expires_in": int(PREVIEW_TTL.total_seconds()),
        "unit": "%",
        "periodicity": "QUARTERLY",
        "geography_level": "DISTRICT",
    }


@router.post("/register", status_code=201)
def register(req: Confirmation, principal: Admin, db: Database):
    if not req.confirmed:
        raise HTTPException(status_code=422, detail="Confirm the synthetic catalog entry first.")
    event = db.query(AuditEvent).filter_by(
        event_id=req.preview_id,
        actor_id=principal.user_id,
        action="SYNTHETIC_CATALOG_PREVIEWED",
        resource_type="scheme",
    ).one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Preview unavailable.")
    if datetime.now(timezone.utc) - event.created_at.replace(tzinfo=timezone.utc) >= PREVIEW_TTL:
        raise HTTPException(status_code=409, detail="Preview expired. Preview the entry again.")
    draft = CatalogDraft.model_validate(event.details["draft"])
    check_available(db, draft)
    provenance = {
        "preview_id": req.preview_id,
        "registered_by": principal.user_id,
        "source_reference": draft.source_reference,
        "dataset_version": draft.dataset_version,
        "source_system": SOURCE,
        "is_synthetic": True,
    }
    scheme = Scheme(
        scheme_id=draft.scheme_id,
        scheme_name=draft.scheme_name,
        ministry=draft.ministry,
        sector=draft.sector,
        target_population=draft.target_population,
        beneficiary_unit=draft.beneficiary_unit,
        saturation_threshold_pct=draft.saturation_threshold_pct,
        source_system=SOURCE,
        status="SYNTHETIC",
        extra_metadata=provenance,
    )
    kpi = KPI(
        kpi_id=draft.kpi_id,
        kpi_name=draft.kpi_name,
        category="OUTPUT",
        unit="%",
        direction="HIGHER_IS_BETTER",
        beneficiary_unit=draft.beneficiary_unit,
        numerator_definition=draft.numerator_definition,
        denominator_definition=draft.denominator_definition,
        periodicity="QUARTERLY",
        extra_metadata=provenance,
    )
    scheme.kpis.append(SchemeKPI(
        kpi=kpi,
        is_primary=True,
        geography_level="DISTRICT",
        construct_slot="coverage",
        weight=1.0,
        target_definition=draft.denominator_definition,
    ))
    db.add(scheme)
    try:
        db.flush()
        record_audit_event(
            db,
            actor_id=principal.user_id,
            actor_role=principal.role,
            action="SYNTHETIC_CATALOG_REGISTERED",
            resource_type="scheme",
            resource_id=draft.scheme_id,
            details={**provenance, "kpi_id": draft.kpi_id},
        )
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="Catalog entry already exists.") from exc
    return {
        "scheme_id": draft.scheme_id,
        "kpi_id": draft.kpi_id,
        "source_system": SOURCE,
        "status": "SYNTHETIC",
        "dataset_version": draft.dataset_version,
    }
