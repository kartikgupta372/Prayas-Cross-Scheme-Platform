"""Repeatable synthetic flagship-scheme seed script.

Why:
    Provides realistic synthetic data for development, demos, and automated
    tests — clearly marked ``is_synthetic=True`` and ``source_id='SYNTHETIC_SEED'``
    — including intentional messy edge cases (missing values, >100% over-reporting,
    and varying KPI units) to prove guardrails work.
"""

from typing import NamedTuple

from sqlalchemy.orm import Session
from app.demo_expansion import expand_demo
from app.demo_history import expand_history
from app.models import DatasetPermission, Geography, KPI, Observation, Scheme, SchemeKPI, User

READ_ONLY_DATASETS = ("catalog", "observations", "analytics")


class DemoAccount(NamedTuple):
    user_id: str
    username: str
    full_name: str
    role: str
    assigned_state_code: str | None = None
    assigned_lgd_code: str | None = None


DEMO_ACCOUNTS = {
    account.username: account
    for account in (
        DemoAccount(user_id="u-admin", username="admin", full_name="Platform Admin", role="platform_admin"),
        DemoAccount(user_id="u-central", username="central", full_name="Central Analyst", role="central_analyst"),
        DemoAccount(user_id="u-contrib-rj", username="contrib_rj", full_name="Rajasthan Contributor", role="state_data_contributor", assigned_state_code="RJ"),
        DemoAccount(user_id="u-analyst-rj", username="analyst_rj", full_name="Rajasthan Analyst", role="state_analyst", assigned_state_code="RJ"),
        DemoAccount(user_id="u-viewer-jpr", username="viewer_jpr", full_name="Jaipur Viewer", role="district_viewer", assigned_state_code="RJ", assigned_lgd_code="0812"),
    )
}


def is_demo_account(user: User) -> bool:
    """Only active, unchanged seed identities may use the local switcher."""
    account = DEMO_ACCOUNTS.get(user.username)
    return bool(
        account
        and user.is_active
        and user.user_id == account.user_id
        and user.role == account.role
        and user.assigned_state_code == account.assigned_state_code
        and user.assigned_lgd_code == account.assigned_lgd_code
    )


def _ensure_default_permissions(db: Session) -> None:
    """Keep existing demo accounts read-only unless explicitly granted more."""
    for user in db.query(User).filter(User.role != "platform_admin").all():
        existing = {
            permission.dataset_key
            for permission in db.query(DatasetPermission)
            .filter(DatasetPermission.user_id == user.user_id)
            .all()
        }
        for dataset_key in READ_ONLY_DATASETS:
            if dataset_key not in existing:
                db.add(
                    DatasetPermission(
                        user_id=user.user_id,
                        dataset_key=dataset_key,
                        can_read=True,
                        can_edit=False,
                        can_add=False,
                        changed_by="system-seed",
                    )
                )
    db.commit()


def seed_database(db: Session) -> None:
    """Idempotently populate reference entities, users, and synthetic observations."""
    if db.query(Scheme).first() is not None:
        expand_demo(db)
        expand_history(db)
        _ensure_default_permissions(db)
        return

    users = [User(**account._asdict()) for account in DEMO_ACCOUNTS.values()]
    db.add_all(users)

    # Geographies (Synthetic LGD-style hierarchy)
    geos = [
        Geography(lgd_code="IND", name="India (Synthetic National)", level="NATIONAL", state_code=None),
        Geography(lgd_code="RJ", name="Rajasthan", level="STATE", parent_lgd_code="IND", state_code="RJ"),
        Geography(lgd_code="MP", name="Madhya Pradesh", level="STATE", parent_lgd_code="IND", state_code="MP"),
        Geography(lgd_code="OD", name="Odisha", level="STATE", parent_lgd_code="IND", state_code="OD"),
        # Rajasthan districts
        Geography(lgd_code="0812", name="Jaipur", level="DISTRICT", parent_lgd_code="RJ", state_code="RJ"),
        Geography(lgd_code="0815", name="Jodhpur", level="DISTRICT", parent_lgd_code="RJ", state_code="RJ"),
        Geography(lgd_code="0820", name="Udaipur", level="DISTRICT", parent_lgd_code="RJ", state_code="RJ"),
        Geography(lgd_code="0825", name="Barmer", level="DISTRICT", parent_lgd_code="RJ", state_code="RJ"),
        # Madhya Pradesh districts
        Geography(lgd_code="2301", name="Bhopal", level="DISTRICT", parent_lgd_code="MP", state_code="MP"),
        Geography(lgd_code="2302", name="Indore", level="DISTRICT", parent_lgd_code="MP", state_code="MP"),
        Geography(lgd_code="2305", name="Dindori", level="DISTRICT", parent_lgd_code="MP", state_code="MP"),
        # Odisha districts
        Geography(lgd_code="2101", name="Khordha", level="DISTRICT", parent_lgd_code="OD", state_code="OD"),
        Geography(lgd_code="2104", name="Koraput", level="DISTRICT", parent_lgd_code="OD", state_code="OD"),
    ]
    db.add_all(geos)

    # 4 Flagship Schemes (with configurable saturation thresholds)
    schemes = [
        Scheme(
            scheme_id="MGNREGA",
            scheme_name="Mahatma Gandhi NREGA (Synthetic)",
            ministry="Ministry of Rural Development",
            sector="Rural Livelihoods",
            objective="Provide guaranteed wage employment to rural households.",
            benefit_type="Wage Employment",
            target_population="Rural households demanding unskilled work",
            beneficiary_unit="household",
            saturation_threshold_pct=95.0,
        ),
        Scheme(
            scheme_id="PMAY-G",
            scheme_name="Pradhan Mantri Awaas Yojana - Gramin (Synthetic)",
            ministry="Ministry of Rural Development",
            sector="Rural Housing",
            objective="Provide pucca houses to eligible homeless rural households.",
            benefit_type="Housing Grant",
            target_population="Eligible homeless/kutcha-house rural households",
            beneficiary_unit="household",
            saturation_threshold_pct=95.0,
        ),
        Scheme(
            scheme_id="JJM",
            scheme_name="Jal Jeevan Mission (Synthetic)",
            ministry="Ministry of Jal Shakti",
            sector="Water & Sanitation",
            objective="Functional household tap connection to every rural household.",
            benefit_type="Infrastructure Connection",
            target_population="Rural households",
            beneficiary_unit="household",
            saturation_threshold_pct=95.0,
        ),
        Scheme(
            scheme_id="PM-KISAN",
            scheme_name="PM-KISAN Samman Nidhi (Synthetic)",
            ministry="Ministry of Agriculture & Farmers Welfare",
            sector="Agriculture",
            objective="Income support to landholding farmer families.",
            benefit_type="Direct Benefit Transfer",
            target_population="Eligible landholding farmer families",
            beneficiary_unit="farmer_family",
            saturation_threshold_pct=92.0,
        ),
    ]
    db.add_all(schemes)

    # KPIs with intentional unit/beneficiary_unit variety for compatibility testing
    kpis = [
        KPI(
            kpi_id="HH_COVERAGE_PCT",
            kpi_name="Eligible Household Coverage (%)",
            category="OUTPUT",
            unit="%",
            beneficiary_unit="household",
            numerator_definition="Verified beneficiary households",
            denominator_definition="Eligible rural households",
            periodicity="QUARTERLY",
        ),
        KPI(
            kpi_id="TAP_CONNECTION_PCT",
            kpi_name="Functional Tap Connection Coverage (%)",
            category="OUTPUT",
            unit="%",
            beneficiary_unit="household",
            numerator_definition="Households with functional tap connection",
            denominator_definition="Eligible rural households",
            periodicity="QUARTERLY",
        ),
        KPI(
            kpi_id="DBT_DISBURSED_INR",
            kpi_name="Direct Benefit Disbursed (INR Lakh)",
            category="INPUT",
            unit="inr_lakh",
            beneficiary_unit="farmer_family",
            numerator_definition="Amount disbursed in INR Lakh",
            denominator_definition="Allocated annual budget",
            periodicity="MONTHLY",
        ),
        KPI(
            kpi_id="FARMER_COVERAGE_PCT",
            kpi_name="Eligible Farmer Family Coverage (%)",
            category="OUTPUT",
            unit="%",
            beneficiary_unit="farmer_family",
            numerator_definition="Verified paid farmer families",
            denominator_definition="Registered eligible farmer families",
            periodicity="QUARTERLY",
        ),
    ]
    db.add_all(kpis)

    mappings = [
        SchemeKPI(scheme_id="MGNREGA", kpi_id="HH_COVERAGE_PCT", construct_slot="coverage", weight=1.0, is_primary=True),
        SchemeKPI(scheme_id="PMAY-G", kpi_id="HH_COVERAGE_PCT", construct_slot="coverage", weight=1.0, is_primary=True),
        SchemeKPI(scheme_id="JJM", kpi_id="TAP_CONNECTION_PCT", construct_slot="coverage", weight=1.0, is_primary=True),
        SchemeKPI(scheme_id="PM-KISAN", kpi_id="FARMER_COVERAGE_PCT", construct_slot="coverage", weight=1.0, is_primary=True),
        SchemeKPI(scheme_id="PM-KISAN", kpi_id="DBT_DISBURSED_INR", construct_slot="disbursement", weight=0.5, is_primary=False),
    ]
    db.add_all(mappings)

    # Synthetic Observations (including messy edge cases: None, >100%)
    obs_data = [
        # MGNREGA FY25-Q4 across districts
        ("MGNREGA", "HH_COVERAGE_PCT", "0812", "2025-Q4", 9650, 10000, 96.5),   # Saturated
        ("MGNREGA", "HH_COVERAGE_PCT", "0815", "2025-Q4", 8900, 10000, 89.0),   # Near saturation
        ("MGNREGA", "HH_COVERAGE_PCT", "0820", "2025-Q4", 7800, 10000, 78.0),   # Below
        ("MGNREGA", "HH_COVERAGE_PCT", "0825", "2025-Q4", 6200, 10000, 62.0),   # Risk district
        ("MGNREGA", "HH_COVERAGE_PCT", "2301", "2025-Q4", 9720, 10000, 97.2),   # Saturated
        ("MGNREGA", "HH_COVERAGE_PCT", "2302", "2025-Q4", 10300, 10000, 103.0), # Intentional over-reported edge case
        ("MGNREGA", "HH_COVERAGE_PCT", "2305", "2025-Q4", 6800, 10000, 68.0),   # Risk district
        ("MGNREGA", "HH_COVERAGE_PCT", "2101", "2025-Q4", 9100, 10000, 91.0),   # Near saturation
        ("MGNREGA", "HH_COVERAGE_PCT", "2104", "2025-Q4", None, 10000, None),   # Intentional missing value edge case
        # MGNREGA historical time series for Jaipur (0812) forecasting
        ("MGNREGA", "HH_COVERAGE_PCT", "0812", "2025-Q1", 8800, 10000, 88.0),
        ("MGNREGA", "HH_COVERAGE_PCT", "0812", "2025-Q2", 9100, 10000, 91.0),
        ("MGNREGA", "HH_COVERAGE_PCT", "0812", "2025-Q3", 9400, 10000, 94.0),
        # JJM FY25-Q4
        ("JJM", "TAP_CONNECTION_PCT", "0812", "2025-Q4", 9550, 10000, 95.5),
        ("JJM", "TAP_CONNECTION_PCT", "0815", "2025-Q4", 8200, 10000, 82.0),
        ("JJM", "TAP_CONNECTION_PCT", "0825", "2025-Q4", 5400, 10000, 54.0),
        ("JJM", "TAP_CONNECTION_PCT", "2301", "2025-Q4", 9600, 10000, 96.0),
        ("JJM", "TAP_CONNECTION_PCT", "2101", "2025-Q4", 8700, 10000, 87.0),
        # PMAY-G FY25-Q4
        ("PMAY-G", "HH_COVERAGE_PCT", "0812", "2025-Q4", 9200, 10000, 92.0),
        ("PMAY-G", "HH_COVERAGE_PCT", "0820", "2025-Q4", 7100, 10000, 71.0),
        ("PMAY-G", "HH_COVERAGE_PCT", "2302", "2025-Q4", 9600, 10000, 96.0),
        # PM-KISAN FY25-Q4
        ("PM-KISAN", "FARMER_COVERAGE_PCT", "0812", "2025-Q4", 9300, 10000, 93.0),
        ("PM-KISAN", "FARMER_COVERAGE_PCT", "0825", "2025-Q4", 7400, 10000, 74.0),
        ("PM-KISAN", "FARMER_COVERAGE_PCT", "2301", "2025-Q4", 9400, 10000, 94.0),
    ]

    for scheme_id, kpi_id, geo, period, num, den, val in obs_data:
        status = "VALID"
        flags = None
        if val is None:
            status = "FLAGGED"
            flags = ["MISSING_VALUE"]
        elif val > 100.0:
            status = "FLAGGED"
            flags = ["ACTUAL_EXCEEDS_ELIGIBLE"]

        db.add(
            Observation(
                scheme_id=scheme_id,
                kpi_id=kpi_id,
                geography_lgd_code=geo,
                period=period,
                periodicity="QUARTERLY",
                value=val,
                numerator_value=num,
                denominator_value=den,
                unit="%",
                source_id="SYNTHETIC_SEED",
                dataset_version="v1.0",
                quality_status=status,
                quality_flags=flags,
            )
        )

    db.flush()
    expand_demo(db)
    expand_history(db)
    _ensure_default_permissions(db)
