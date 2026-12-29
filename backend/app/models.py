from datetime import datetime, timezone
from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


class Geography(Base):
    __tablename__ = "geographies"

    lgd_code: Mapped[str] = mapped_column(String(32), primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    level: Mapped[str] = mapped_column(String(32), nullable=False)  # national | state | district | block
    parent_lgd_code: Mapped[str | None] = mapped_column(String(32), ForeignKey("geographies.lgd_code"), nullable=True)
    state_code: Mapped[str | None] = mapped_column(String(16), nullable=True)


class Scheme(Base):
    __tablename__ = "schemes"

    scheme_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    scheme_name: Mapped[str] = mapped_column(String(200), nullable=False)
    ministry_name: Mapped[str] = mapped_column(String(160), nullable=False)
    sector_name: Mapped[str] = mapped_column(String(100), nullable=False)
    objective: Mapped[str] = mapped_column(Text, nullable=False)
    benefit_type: Mapped[str] = mapped_column(String(80), nullable=False)
    target_population: Mapped[str] = mapped_column(String(200), nullable=False)
    eligibility_summary: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="ACTIVE")
    source_system: Mapped[str] = mapped_column(String(80), nullable=False, default="SYNTHETIC_DEMO")

    kpis: Mapped[list["KPI"]] = relationship(back_populates="scheme", cascade="all, delete-orphan")


class KPI(Base):
    __tablename__ = "kpis"

    kpi_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    scheme_id: Mapped[str] = mapped_column(String(64), ForeignKey("schemes.scheme_id"), nullable=False)
    kpi_name: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(32), nullable=False)  # input | process | output | outcome | impact
    unit: Mapped[str] = mapped_column(String(64), nullable=False)  # count | percentage | INR | days
    beneficiary_unit: Mapped[str] = mapped_column(String(64), nullable=False)  # household | person | farmer | connection
    numerator_definition: Mapped[str] = mapped_column(Text, nullable=False)
    denominator_definition: Mapped[str | None] = mapped_column(Text, nullable=True)
    direction: Mapped[str] = mapped_column(String(32), nullable=False, default="HIGHER_IS_BETTER")
    periodicity: Mapped[str] = mapped_column(String(32), nullable=False)  # monthly | quarterly | annual
    geography_level: Mapped[str] = mapped_column(String(32), nullable=False)  # state | district | block

    scheme: Mapped["Scheme"] = relationship(back_populates="kpis")


class Observation(Base):
    __tablename__ = "observations"

    observation_id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    scheme_id: Mapped[str] = mapped_column(String(64), ForeignKey("schemes.scheme_id"), nullable=False)
    kpi_id: Mapped[str] = mapped_column(String(64), ForeignKey("kpis.kpi_id"), nullable=False)
    lgd_code: Mapped[str] = mapped_column(String(32), ForeignKey("geographies.lgd_code"), nullable=False)
    period: Mapped[str] = mapped_column(String(32), nullable=False)  # e.g., 2025-26-Q3
    periodicity: Mapped[str] = mapped_column(String(32), nullable=False)
    value: Mapped[float | None] = mapped_column(Float, nullable=True)
    numerator_value: Mapped[float | None] = mapped_column(Float, nullable=True)
    denominator_value: Mapped[float | None] = mapped_column(Float, nullable=True)
    unit: Mapped[str] = mapped_column(String(64), nullable=False)
    dataset_version: Mapped[str] = mapped_column(String(64), nullable=False)
    quality_status: Mapped[str] = mapped_column(String(48), nullable=False, default="APPROVED")
    source_id: Mapped[str] = mapped_column(String(80), nullable=False, default="SYNTHETIC_SEED_V1")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )

