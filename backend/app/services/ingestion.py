"""Flexible, zero-preassumption data ingestion and validation service (Phase 1).

Why:
    Per PRD Section 10 (Compatibility):
    "Make sure that in whatever form the data is input like some field could
    remain unwritten, make sure data is stored in proper format and fit in the
    available placeholder and there should not be any preassumptions."

How:
    - Accepts partial/messy JSON records where any optional field may be omitted,
      blank, "N/A", "null", "-", or None.
    - Maps common column aliases into canonical observation fields without
      assuming strict header naming.
    - Preserves any unmapped/custom fields verbatim inside ``extra_payload``.
    - Never coerces missing numbers to ``0`` — missing stays ``None``.
    - Classifies each row as ``VALID``, ``FLAGGED``, or ``REJECTED`` with
      explicit, human-readable quality flags.
"""

from typing import Any
from sqlalchemy.orm import Session

from app.models import Geography, KPI, Observation, Scheme

# Canonical field -> accepted input aliases (case-insensitive)
FIELD_ALIASES: dict[str, tuple[str, ...]] = {
    "scheme_id": ("scheme_id", "scheme", "scheme_code", "schemeid"),
    "kpi_id": ("kpi_id", "kpi", "kpi_code", "kpiid", "indicator_id"),
    "geography_lgd_code": (
        "geography_lgd_code",
        "lgd_code",
        "district_code",
        "geo_code",
        "geography",
        "lgd",
    ),
    "period": ("period", "reporting_period", "fy", "month", "year"),
    "periodicity": ("periodicity", "frequency"),
    "value": ("value", "percentage", "pct", "score", "metric_value"),
    "numerator_value": (
        "numerator_value",
        "numerator",
        "actual",
        "actual_beneficiaries",
        "covered",
    ),
    "denominator_value": (
        "denominator_value",
        "denominator",
        "eligible",
        "eligible_population",
        "target",
    ),
    "unit": ("unit", "units", "uom"),
}

NULL_SENTINELS = {"", "n/a", "na", "null", "none", "-", "--", "missing", "nan"}


def _clean_string(val: Any) -> str | None:
    if val is None:
        return None
    s = str(val).strip()
    if s.lower() in NULL_SENTINELS:
        return None
    return s


def _clean_float(val: Any) -> tuple[float | None, bool]:
    """Parse an optional float without ever coercing missing values to 0.

    Returns ``(parsed_value, had_parse_error)``.
    """
    if val is None:
        return None, False
    if isinstance(val, (int, float)) and not isinstance(val, bool):
        return float(val), False
    s = str(val).strip()
    if s.lower() in NULL_SENTINELS:
        return None, False
    # Handle common percentage suffix or thousand separators gracefully
    normalized = s.replace(",", "").rstrip("%").strip()
    try:
        return float(normalized), False
    except ValueError:
        return None, True


def normalize_raw_row(raw: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any], list[str]]:
    """Map a single raw input dict into canonical fields + extra_payload + parse flags."""
    lower_map = {str(k).strip().lower(): k for k in raw.keys()}
    used_raw_keys: set[str] = set()
    canonical: dict[str, Any] = {}
    parse_flags: list[str] = []

    for canon_field, aliases in FIELD_ALIASES.items():
        matched_key = None
        for alias in aliases:
            if alias in lower_map:
                matched_key = lower_map[alias]
                break
        if matched_key is None:
            canonical[canon_field] = None
            continue

        used_raw_keys.add(matched_key)
        raw_val = raw.get(matched_key)

        if canon_field in {"value", "numerator_value", "denominator_value"}:
            parsed, err = _clean_float(raw_val)
            canonical[canon_field] = parsed
            if err:
                parse_flags.append(f"INVALID_NUMERIC_{canon_field.upper()}")
        else:
            canonical[canon_field] = _clean_string(raw_val)

    # Preserve every unmapped field verbatim (zero-preassumption requirement).
    extra_payload = {
        str(k): v for k, v in raw.items() if k not in used_raw_keys
    }
    return canonical, extra_payload, parse_flags


def validate_submission_rows(
    db: Session,
    rows: list[dict[str, Any]],
) -> dict[str, Any]:
    """Validate a batch of flexible input rows against DB reference entities.

    Returns a structured report containing normalized rows and counts for
    ``VALID``, ``FLAGGED``, and ``REJECTED`` rows.
    """
    known_schemes = {s.scheme_id for s in db.query(Scheme.scheme_id).all()}
    known_kpis = {k.kpi_id for k in db.query(KPI.kpi_id).all()}
    known_geos = {g.lgd_code for g in db.query(Geography.lgd_code).all()}

    seen_keys: set[tuple[str | None, str | None, str | None, str | None]] = set()
    results: list[dict[str, Any]] = []
    valid_count = 0
    flagged_count = 0
    rejected_count = 0

    for idx, raw in enumerate(rows):
        canonical, extra_payload, flags = normalize_raw_row(raw)
        critical_errors: list[str] = []

        # Required identity keys (reject only if impossible to attach to schema)
        for req in ("scheme_id", "kpi_id", "geography_lgd_code", "period"):
            if not canonical.get(req):
                critical_errors.append(f"MISSING_REQUIRED_{req.upper()}")

        if canonical["scheme_id"] and canonical["scheme_id"] not in known_schemes:
            critical_errors.append(f"UNKNOWN_SCHEME:{canonical['scheme_id']}")
        if canonical["kpi_id"] and canonical["kpi_id"] not in known_kpis:
            critical_errors.append(f"UNKNOWN_KPI:{canonical['kpi_id']}")
        if (
            canonical["geography_lgd_code"]
            and canonical["geography_lgd_code"] not in known_geos
        ):
            critical_errors.append(f"UNKNOWN_GEOGRAPHY:{canonical['geography_lgd_code']}")

        # Duplicate check inside batch
        dedup_key = (
            canonical["scheme_id"],
            canonical["kpi_id"],
            canonical["geography_lgd_code"],
            canonical["period"],
        )
        if not critical_errors:
            if dedup_key in seen_keys:
                flags.append("DUPLICATE_IN_BATCH")
            else:
                seen_keys.add(dedup_key)

        # Data integrity quality checks (never coerce NULL to 0)
        num = canonical["numerator_value"]
        den = canonical["denominator_value"]
        val = canonical["value"]

        if val is None and num is None:
            flags.append("MISSING_VALUE")
        if num is not None and den is None:
            flags.append("MISSING_DENOMINATOR")
        if den is not None and den <= 0:
            flags.append("NON_POSITIVE_DENOMINATOR")
        if num is not None and num < 0:
            flags.append("NEGATIVE_NUMERATOR")
        if val is not None and val < 0:
            flags.append("NEGATIVE_VALUE")
        if num is not None and den is not None and den > 0 and num > den:
            flags.append("ACTUAL_EXCEEDS_ELIGIBLE")

        if critical_errors:
            status = "REJECTED"
            rejected_count += 1
        elif flags:
            status = "FLAGGED"
            flagged_count += 1
        else:
            status = "VALID"
            valid_count += 1

        results.append(
            {
                "row_index": idx,
                "status": status,
                "canonical": canonical,
                "extra_payload": extra_payload,
                "flags": flags,
                "errors": critical_errors,
            }
        )

    return {
        "row_count": len(rows),
        "valid_row_count": valid_count,
        "flagged_row_count": flagged_count,
        "rejected_row_count": rejected_count,
        "rows": results,
    }


def publish_validated_rows(
    db: Session,
    validation_report: dict[str, Any],
    *,
    source_id: str,
    dataset_version: str,
) -> int:
    """Persist VALID and FLAGGED rows as immutable versioned Observations.

    REJECTED rows are excluded from published analytics.
    """
    inserted = 0
    for item in validation_report["rows"]:
        if item["status"] == "REJECTED":
            continue
        c = item["canonical"]
        # Derive percentage only if both numerator and valid positive denominator exist
        computed_value = c["value"]
        if (
            computed_value is None
            and c["numerator_value"] is not None
            and c["denominator_value"] is not None
            and c["denominator_value"] > 0
        ):
            computed_value = round(
                (c["numerator_value"] / c["denominator_value"]) * 100.0, 2
            )

        obs = Observation(
            scheme_id=c["scheme_id"],
            kpi_id=c["kpi_id"],
            geography_lgd_code=c["geography_lgd_code"],
            period=c["period"],
            periodicity=c["periodicity"],
            value=computed_value,
            numerator_value=c["numerator_value"],
            denominator_value=c["denominator_value"],
            unit=c["unit"],
            source_id=source_id,
            dataset_version=dataset_version,
            quality_status=item["status"],
            quality_flags=item["flags"] or None,
            extra_payload=item["extra_payload"] or None,
        )
        db.add(obs)
        inserted += 1

    db.commit()
    return inserted

