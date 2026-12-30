"""Deterministic KPI Comparability & Scheme Relationship Engine (Phase 2).

Why:
    System Specification Section 4 requires comparability to be deterministic
    (rule-based first), multi-dimensional, and transparent. Never subtract or
    directly compare KPIs whose units, beneficiary units, denominators, or
    periodicities do not align.
"""

from typing import Any
from app.models import KPI, Scheme

# Documented unit conversion groups for TRANSFORMABLE classification
TRANSFORMABLE_UNIT_GROUPS: list[set[str]] = [
    {"%", "percent", "percentage", "ratio_0_1"},
    {"inr", "rs", "inr_lakh", "inr_crore", "rupees"},
    {"count", "thousands", "lakhs"},
]


def _norm(val: str | None) -> str:
    return (val or "").strip().lower()


def _units_transformable(unit_a: str, unit_b: str) -> bool:
    if not unit_a or not unit_b:
        return False
    for group in TRANSFORMABLE_UNIT_GROUPS:
        if unit_a in group and unit_b in group:
            return True
    return False


def evaluate_kpi_compatibility(kpi_a: KPI, kpi_b: KPI) -> dict[str, Any]:
    """Deterministically evaluate comparability between two KPI definitions.

    Returns compatibility class (``DIRECT``, ``TRANSFORMABLE``, ``CONTEXTUAL``,
    or ``INCOMPATIBLE``), dimension-by-dimension checks, and explanation.
    """
    unit_a, unit_b = _norm(kpi_a.unit), _norm(kpi_b.unit)
    ben_a, ben_b = _norm(kpi_a.beneficiary_unit), _norm(kpi_b.beneficiary_unit)
    den_a, den_b = _norm(kpi_a.denominator_definition), _norm(kpi_b.denominator_definition)
    per_a, per_b = _norm(kpi_a.periodicity), _norm(kpi_b.periodicity)
    cat_a, cat_b = _norm(kpi_a.category), _norm(kpi_b.category)

    checks = {
        "unit_match": bool(unit_a and unit_b and unit_a == unit_b),
        "unit_transformable": _units_transformable(unit_a, unit_b),
        "beneficiary_unit_match": bool(ben_a and ben_b and ben_a == ben_b),
        "denominator_match": bool(den_a and den_b and den_a == den_b),
        "periodicity_match": bool(per_a and per_b and per_a == per_b),
        "category_match": bool(cat_a and cat_b and cat_a == cat_b),
    }

    reasons: list[str] = []
    if not checks["beneficiary_unit_match"]:
        reasons.append(
            f"Beneficiary unit mismatch: '{kpi_a.beneficiary_unit}' vs '{kpi_b.beneficiary_unit}'."
        )
    if not checks["unit_match"]:
        if checks["unit_transformable"]:
            reasons.append(
                f"Units differ ('{kpi_a.unit}' vs '{kpi_b.unit}') but are transformable via documented conversion."
            )
        else:
            reasons.append(
                f"Incompatible units: '{kpi_a.unit}' vs '{kpi_b.unit}'."
            )
    if not checks["periodicity_match"]:
        reasons.append(
            f"Periodicity mismatch: '{kpi_a.periodicity}' vs '{kpi_b.periodicity}'."
        )
    if not checks["denominator_match"]:
        reasons.append(
            f"Denominator definitions differ: '{kpi_a.denominator_definition}' vs '{kpi_b.denominator_definition}'."
        )

    # Strict deterministic gate ordering
    if not ben_a or not ben_b or not unit_a or not unit_b:
        compat_class = "CONTEXTUAL" if checks["category_match"] else "INCOMPATIBLE"
        reasons.append("Incomplete metadata prevents direct comparison.")
    elif not checks["beneficiary_unit_match"]:
        compat_class = "CONTEXTUAL" if checks["category_match"] else "INCOMPATIBLE"
    elif checks["unit_match"] and checks["denominator_match"] and checks["periodicity_match"]:
        compat_class = "DIRECT"
        reasons.append("Unit, beneficiary unit, denominator, and periodicity align.")
    elif (checks["unit_match"] or checks["unit_transformable"]) and checks["periodicity_match"]:
        compat_class = "TRANSFORMABLE"
    elif checks["category_match"]:
        compat_class = "CONTEXTUAL"
    else:
        compat_class = "INCOMPATIBLE"

    return {
        "kpi_a_id": kpi_a.kpi_id,
        "kpi_b_id": kpi_b.kpi_id,
        "compatibility_class": compat_class,
        "allow_direct_comparison": compat_class == "DIRECT",
        "allow_subtraction": compat_class == "DIRECT",
        "checks": checks,
        "reasons": reasons,
        "method_version": "rule-engine-v1.0",
    }


def evaluate_scheme_relationship(
    scheme_a: Scheme,
    scheme_b: Scheme,
    kpi_pairs: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Rule-based candidate relationship scoring between two schemes.

    Maps to the 4 PRD edge states:
      - ``RED`` (score >= 0.70): highly comparable
      - ``BLUE`` (0.40 <= score < 0.70): partially comparable
      - ``YELLOW`` (0.20 <= score < 0.40): edge-case similarity
      - ``NONE`` (score < 0.20): not similar / no edge
    """
    score = 0.0
    evidence: list[str] = []
    limitations: list[str] = [
        "Rule-based metadata alignment only; does not prove causal impact or individual household overlap."
    ]

    if _norm(scheme_a.sector) and _norm(scheme_a.sector) == _norm(scheme_b.sector):
        score += 0.30
        evidence.append(f"Shared sector: {scheme_a.sector}.")
    if _norm(scheme_a.ministry) and _norm(scheme_a.ministry) == _norm(scheme_b.ministry):
        score += 0.15
        evidence.append(f"Shared ministry: {scheme_a.ministry}.")
    if (
        _norm(scheme_a.beneficiary_unit)
        and _norm(scheme_a.beneficiary_unit) == _norm(scheme_b.beneficiary_unit)
    ):
        score += 0.25
        evidence.append(f"Shared beneficiary unit: {scheme_a.beneficiary_unit}.")
    if (
        _norm(scheme_a.benefit_type)
        and _norm(scheme_a.benefit_type) == _norm(scheme_b.benefit_type)
    ):
        score += 0.15
        evidence.append(f"Shared benefit type: {scheme_a.benefit_type}.")

    # Incorporate KPI compatibility evidence if supplied
    direct_matches = 0
    if kpi_pairs:
        direct_matches = sum(
            1 for p in kpi_pairs if p["compatibility_class"] == "DIRECT"
        )
        transformable_matches = sum(
            1 for p in kpi_pairs if p["compatibility_class"] == "TRANSFORMABLE"
        )
        if direct_matches > 0:
            score += 0.25
            evidence.append(f"{direct_matches} directly comparable KPI pair(s).")
        elif transformable_matches > 0:
            score += 0.12
            evidence.append(f"{transformable_matches} transformable KPI pair(s).")

    score = round(min(score, 1.0), 2)

    if score >= 0.70:
        edge_color = "RED"
        similarity_class = "HIGHLY_COMPARABLE"
    elif score >= 0.40:
        edge_color = "BLUE"
        similarity_class = "PARTIALLY_COMPARABLE"
    elif score >= 0.20:
        edge_color = "YELLOW"
        similarity_class = "EDGE_CASE"
    else:
        edge_color = "NONE"
        similarity_class = "NOT_SIMILAR"

    if not evidence:
        evidence.append("No shared sector, ministry, beneficiary unit, or compatible KPI found.")

    return {
        "scheme_a_id": scheme_a.scheme_id,
        "scheme_b_id": scheme_b.scheme_id,
        "similarity_score": score,
        "edge_color": edge_color,
        "similarity_class": similarity_class,
        "direct_kpi_matches": direct_matches,
        "evidence": evidence,
        "limitations": limitations,
        "method_version": "rule-engine-v1.0",
    }

