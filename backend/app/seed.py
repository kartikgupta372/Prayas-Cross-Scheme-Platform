"""
Repeatable Python CLI/seed script for PRAYAS Scheme Intelligence vertical slice.
Models 4 realistic Indian flagship schemes (MGNREGA, PMAY-G, PM-KISAN, Jal Jeevan Mission)
with intentional messy edge cases:
  1. Unit mismatch: household vs person/farmer vs tap_connection
  2. Missing denominator: one district observation for MGNREGA has denominator_value = None
  3. Actual > Eligible anomaly: one district for Jal Jeevan Mission has actual > eligible
  4. LGD level mismatch: JJM KPI at block level vs PM-KISAN at district level
"""

from sqlalchemy.orm import Session

from app.db import Base, SessionLocal, engine
from app.models import KPI, Geography, Observation, Scheme


DATASET_VERSION = "2026.12.synthetic-v1"


def seed_database(db: Session) -> None:
    # Clear existing synthetic seed data idempotently
    db.query(Observation).delete()
    db.query(KPI).delete()
    db.query(Scheme).delete()
    db.query(Geography).delete()
    db.commit()

    geographies = [
        Geography(lgd_code="IN", name="India", level="national", parent_lgd_code=None, state_code=None),
        Geography(lgd_code="ST-08", name="Rajasthan", level="state", parent_lgd_code="IN", state_code="08"),
        Geography(lgd_code="ST-23", name="Madhya Pradesh", level="state", parent_lgd_code="IN", state_code="23"),
        Geography(lgd_code="ST-21", name="Odisha", level="state", parent_lgd_code="IN", state_code="21"),
        # Districts
        Geography(lgd_code="DT-0801", name="Jaipur", level="district", parent_lgd_code="ST-08", state_code="08"),
        Geography(lgd_code="DT-0802", name="Barmer", level="district", parent_lgd_code="ST-08", state_code="08"),
        Geography(lgd_code="DT-2301", name="Bhopal", level="district", parent_lgd_code="ST-23", state_code="23"),
        Geography(lgd_code="DT-2302", name="Mandla", level="district", parent_lgd_code="ST-23", state_code="23"),
        Geography(lgd_code="DT-2101", name="Cuttack", level="district", parent_lgd_code="ST-21", state_code="21"),
        Geography(lgd_code="DT-2102", name="Koraput", level="district", parent_lgd_code="ST-21", state_code="21"),
        # Block-level geography (for LGD level mismatch edge case)
        Geography(lgd_code="BL-080101", name="Amber Block (Jaipur)", level="block", parent_lgd_code="DT-0801", state_code="08"),
    ]
    db.add_all(geographies)

    schemes = [
        Scheme(
            scheme_id="MGNREGA",
            scheme_name="Mahatma Gandhi National Rural Employment Guarantee Act (MGNREGA)",
            ministry_name="Ministry of Rural Development",
            sector_name="Rural Livelihoods & Employment",
            objective="Provide at least 100 days of guaranteed wage employment in a financial year to every rural household whose adult members volunteer to do unskilled manual work.",
            benefit_type="Wage Employment",
            target_population="Rural households volunteering for unskilled manual work",
            eligibility_summary="Adult members of rural households with active job cards.",
            source_system="SYNTHETIC_DEMO",
        ),
        Scheme(
            scheme_id="PMAY-G",
            scheme_name="Pradhan Mantri Awaas Yojana - Gramin (PMAY-G)",
            ministry_name="Ministry of Rural Development",
            sector_name="Rural Housing & Infrastructure",
            objective="Provide pucca houses with basic amenities to all houseless households and those living in kutcha/dilapidated houses in rural areas.",
            benefit_type="Housing Assistance",
            target_population="Eligible rural houseless / kutcha-house households per SECC/Awaas+ list",
            eligibility_summary="Rural households prioritized via SECC 2011 / Awaas+ deprivation criteria.",
            source_system="SYNTHETIC_DEMO",
        ),
        Scheme(
            scheme_id="PM-KISAN",
            scheme_name="Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)",
            ministry_name="Ministry of Agriculture & Farmers Welfare",
            sector_name="Agriculture & Income Support",
            objective="Supplement financial needs of landholding farmer families through direct income support of INR 6,000 per year.",
            benefit_type="Direct Benefit Transfer",
            target_population="Eligible landholding farmer families subject to exclusion criteria",
            eligibility_summary="Landholding farmer families excluding institutional/high-income tax categories.",
            source_system="SYNTHETIC_DEMO",
        ),
        Scheme(
            scheme_id="JJM",
            scheme_name="Jal Jeevan Mission (Har Ghar Jal)",
            ministry_name="Ministry of Jal Shakti",
            sector_name="Rural Drinking Water",
            objective="Provide Functional Household Tap Connection (FHTC) to every rural household.",
            benefit_type="Water Infrastructure Connection",
            target_population="All rural households without functional tap water connection",
            eligibility_summary="All rural households in habitations/villages mapped under LGD.",
            source_system="SYNTHETIC_DEMO",
        ),
    ]
    db.add_all(schemes)

    kpis = [
        KPI(
            kpi_id="MGNREGA-HH-WORK",
            scheme_id="MGNREGA",
            kpi_name="Households Provided Wage Employment",
            description="Count of rural households provided at least 1 day of wage employment vs active job-card households.",
            category="output",
            unit="count",
            beneficiary_unit="household",
            numerator_definition="Distinct rural households that worked in the reporting window",
            denominator_definition="Active job-card rural households in LGD district",
            direction="HIGHER_IS_BETTER",
            periodicity="quarterly",
            geography_level="district",
        ),
        KPI(
            kpi_id="PMAYG-HH-COMPLETED",
            scheme_id="PMAY-G",
            kpi_name="Sanctioned Rural Houses Completed",
            description="Count of rural households with completed pucca houses vs eligible target households.",
            category="output",
            unit="count",
            beneficiary_unit="household",
            numerator_definition="Verified completed pucca houses for eligible households",
            denominator_definition="Verified eligible rural households (SECC + Awaas+)",
            direction="HIGHER_IS_BETTER",
            periodicity="quarterly",
            geography_level="district",
        ),
        KPI(
            kpi_id="PMKISAN-FARMERS-PAID",
            scheme_id="PM-KISAN",
            kpi_name="Registered Farmers Receiving Installment",
            description="Individual verified landholding farmers receiving DBT installment vs verified eligible farmers.",
            category="output",
            unit="count",
            beneficiary_unit="person",
            numerator_definition="Verified farmer beneficiaries paid in installment cycle",
            denominator_definition="Verified eligible landholding farmers in district",
            direction="HIGHER_IS_BETTER",
            periodicity="quarterly",
            geography_level="district",
        ),
        KPI(
            kpi_id="JJM-FHTC-PROVIDED",
            scheme_id="JJM",
            kpi_name="Functional Household Tap Connections (District)",
            description="Rural households provided functional tap connections vs total rural households.",
            category="output",
            unit="count",
            beneficiary_unit="tap_connection",
            numerator_definition="Rural households with certified functional tap connection",
            denominator_definition="Total mapped rural households in district",
            direction="HIGHER_IS_BETTER",
            periodicity="quarterly",
            geography_level="district",
        ),
        KPI(
            kpi_id="JJM-FHTC-BLOCK",
            scheme_id="JJM",
            kpi_name="Functional Household Tap Connections (Block-Level)",
            description="Block-level household tap connection count (used to demonstrate LGD granularity mismatch).",
            category="output",
            unit="count",
            beneficiary_unit="household",
            numerator_definition="Rural households with tap connection in block",
            denominator_definition="Total rural households in block",
            direction="HIGHER_IS_BETTER",
            periodicity="monthly",
            geography_level="block",
        ),
    ]
    db.add_all(kpis)

    period = "2025-26-Q3"
    observations = [
        # MGNREGA (Rajasthan, MP, Odisha) — note Koraput DT-2102 intentionally has missing denominator!
        Observation(scheme_id="MGNREGA", kpi_id="MGNREGA-HH-WORK", lgd_code="DT-0801", period=period, periodicity="quarterly", value=78.5, numerator_value=94200, denominator_value=120000, unit="count", dataset_version=DATASET_VERSION, quality_status="APPROVED"),
        Observation(scheme_id="MGNREGA", kpi_id="MGNREGA-HH-WORK", lgd_code="DT-0802", period=period, periodicity="quarterly", value=64.2, numerator_value=118770, denominator_value=185000, unit="count", dataset_version=DATASET_VERSION, quality_status="APPROVED"),
        Observation(scheme_id="MGNREGA", kpi_id="MGNREGA-HH-WORK", lgd_code="DT-2301", period=period, periodicity="quarterly", value=71.0, numerator_value=56800, denominator_value=80000, unit="count", dataset_version=DATASET_VERSION, quality_status="APPROVED"),
        Observation(scheme_id="MGNREGA", kpi_id="MGNREGA-HH-WORK", lgd_code="DT-2302", period=period, periodicity="quarterly", value=82.4, numerator_value=115360, denominator_value=140000, unit="count", dataset_version=DATASET_VERSION, quality_status="APPROVED"),
        Observation(scheme_id="MGNREGA", kpi_id="MGNREGA-HH-WORK", lgd_code="DT-2101", period=period, periodicity="quarterly", value=69.5, numerator_value=76450, denominator_value=110000, unit="count", dataset_version=DATASET_VERSION, quality_status="APPROVED"),
        Observation(scheme_id="MGNREGA", kpi_id="MGNREGA-HH-WORK", lgd_code="DT-2102", period=period, periodicity="quarterly", value=None, numerator_value=88400, denominator_value=None, unit="count", dataset_version=DATASET_VERSION, quality_status="MISSING_DENOMINATOR"),

        # PMAY-G (same household unit + district + quarterly as MGNREGA -> DIRECT comparability!)
        Observation(scheme_id="PMAY-G", kpi_id="PMAYG-HH-COMPLETED", lgd_code="DT-0801", period=period, periodicity="quarterly", value=81.0, numerator_value=32400, denominator_value=40000, unit="count", dataset_version=DATASET_VERSION, quality_status="APPROVED"),
        Observation(scheme_id="PMAY-G", kpi_id="PMAYG-HH-COMPLETED", lgd_code="DT-0802", period=period, periodicity="quarterly", value=59.0, numerator_value=38350, denominator_value=65000, unit="count", dataset_version=DATASET_VERSION, quality_status="APPROVED"),
        Observation(scheme_id="PMAY-G", kpi_id="PMAYG-HH-COMPLETED", lgd_code="DT-2301", period=period, periodicity="quarterly", value=86.5, numerator_value=24220, denominator_value=28000, unit="count", dataset_version=DATASET_VERSION, quality_status="APPROVED"),
        Observation(scheme_id="PMAY-G", kpi_id="PMAYG-HH-COMPLETED", lgd_code="DT-2302", period=period, periodicity="quarterly", value=74.0, numerator_value=42920, denominator_value=58000, unit="count", dataset_version=DATASET_VERSION, quality_status="APPROVED"),
        Observation(scheme_id="PMAY-G", kpi_id="PMAYG-HH-COMPLETED", lgd_code="DT-2101", period=period, periodicity="quarterly", value=88.0, numerator_value=45760, denominator_value=52000, unit="count", dataset_version=DATASET_VERSION, quality_status="APPROVED"),
        Observation(scheme_id="PMAY-G", kpi_id="PMAYG-HH-COMPLETED", lgd_code="DT-2102", period=period, periodicity="quarterly", value=62.5, numerator_value=45000, denominator_value=72000, unit="count", dataset_version=DATASET_VERSION, quality_status="APPROVED"),

        # PM-KISAN (beneficiary_unit = person -> incompatible with household schemes)
        Observation(scheme_id="PM-KISAN", kpi_id="PMKISAN-FARMERS-PAID", lgd_code="DT-0801", period=period, periodicity="quarterly", value=89.0, numerator_value=213600, denominator_value=240000, unit="count", dataset_version=DATASET_VERSION, quality_status="APPROVED"),
        Observation(scheme_id="PM-KISAN", kpi_id="PMKISAN-FARMERS-PAID", lgd_code="DT-0802", period=period, periodicity="quarterly", value=79.0, numerator_value=173800, denominator_value=220000, unit="count", dataset_version=DATASET_VERSION, quality_status="APPROVED"),
        Observation(scheme_id="PM-KISAN", kpi_id="PMKISAN-FARMERS-PAID", lgd_code="DT-2301", period=period, periodicity="quarterly", value=91.2, numerator_value=109440, denominator_value=120000, unit="count", dataset_version=DATASET_VERSION, quality_status="APPROVED"),

        # JJM — note Bhopal DT-2301 intentionally has actual > eligible (154,000 > 150,000) to test anomaly flagging!
        Observation(scheme_id="JJM", kpi_id="JJM-FHTC-PROVIDED", lgd_code="DT-0801", period=period, periodicity="quarterly", value=67.5, numerator_value=202500, denominator_value=300000, unit="count", dataset_version=DATASET_VERSION, quality_status="APPROVED"),
        Observation(scheme_id="JJM", kpi_id="JJM-FHTC-PROVIDED", lgd_code="DT-0802", period=period, periodicity="quarterly", value=48.0, numerator_value=134400, denominator_value=280000, unit="count", dataset_version=DATASET_VERSION, quality_status="APPROVED"),
        Observation(scheme_id="JJM", kpi_id="JJM-FHTC-PROVIDED", lgd_code="DT-2301", period=period, periodicity="quarterly", value=102.67, numerator_value=154000, denominator_value=150000, unit="count", dataset_version=DATASET_VERSION, quality_status="FLAGGED_ANOMALY"),
        Observation(scheme_id="JJM", kpi_id="JJM-FHTC-BLOCK", lgd_code="BL-080101", period="2025-12", periodicity="monthly", value=71.2, numerator_value=28480, denominator_value=40000, unit="count", dataset_version=DATASET_VERSION, quality_status="APPROVED"),
    ]
    db.add_all(observations)
    db.commit()


def main() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
        print(f"Seeded PRAYAS vertical-slice dataset ({DATASET_VERSION}) successfully.")
    finally:
        db.close()


if __name__ == "__main__":
    main()

