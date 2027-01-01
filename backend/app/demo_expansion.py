"""Synthetic nationwide demo panel. Names are illustrative and codes are not LGD."""
from hashlib import sha256
from sqlalchemy.orm import Session

from app.models import Geography, KPI, Observation, Scheme, SchemeKPI

# Synthetic keys are stable even when the state order changes. Existing districts
# belong to the original fixture and retain their original identifiers.
REGIONS = {
    "AP": ("Andhra Pradesh", "Guntur|Kurnool|Visakhapatnam|Chittoor|Srikakulam"),
    "AR": ("Arunachal Pradesh", "Papum Pare|Tawang|East Siang|West Kameng|Lohit"),
    "AS": ("Assam", "Kamrup|Dibrugarh|Cachar|Jorhat|Barpeta"),
    "BR": ("Bihar", "Patna|Gaya|Bhagalpur|Purnia|Muzaffarpur"),
    "CG": ("Chhattisgarh", "Raipur|Durg|Bilaspur|Bastar|Korba"),
    "GA": ("Goa", "North Goa|South Goa"),
    "GJ": ("Gujarat", "Ahmedabad|Surat|Rajkot|Kutch|Vadodara"),
    "HR": ("Haryana", "Gurugram|Karnal|Hisar|Rohtak|Ambala"),
    "HP": ("Himachal Pradesh", "Shimla|Mandi|Kullu|Kangra|Solan"),
    "JH": ("Jharkhand", "Ranchi|Dhanbad|Bokaro|Dumka|Hazaribagh"),
    "KA": ("Karnataka", "Bengaluru Urban|Mysuru|Belagavi|Dharwad|Kalaburagi"),
    "KL": ("Kerala", "Thiruvananthapuram|Ernakulam|Kozhikode|Idukki|Wayanad"),
    "MH": ("Maharashtra", "Pune|Nagpur|Nashik|Raigad|Satara"),
    "MN": ("Manipur", "Imphal East|Imphal West|Thoubal|Bishnupur|Senapati"),
    "ML": ("Meghalaya", "East Khasi Hills|West Garo Hills|Ri Bhoi|West Khasi Hills|East Garo Hills"),
    "MZ": ("Mizoram", "Aizawl|Lunglei|Champhai|Kolasib|Serchhip"),
    "NL": ("Nagaland", "Kohima|Dimapur|Mon|Phek|Wokha"),
    "PB": ("Punjab", "Amritsar|Ludhiana|Patiala|Bathinda|Jalandhar"),
    "SK": ("Sikkim", "Gangtok|Gyalshing|Mangan|Namchi|Pakyong"),
    "TN": ("Tamil Nadu", "Chennai|Coimbatore|Madurai|Salem|Tiruchirappalli"),
    "TS": ("Telangana", "Hyderabad|Warangal|Karimnagar|Nizamabad|Khammam"),
    "TR": ("Tripura", "West Tripura|Dhalai|Gomati|North Tripura|Sepahijala"),
    "UP": ("Uttar Pradesh", "Lucknow|Varanasi|Agra|Gorakhpur|Prayagraj"),
    "UK": ("Uttarakhand", "Dehradun|Haridwar|Nainital|Almora|Chamoli"),
    "WB": ("West Bengal", "Kolkata|Howrah|Darjeeling|Nadia|Purulia"),
    "AN": ("Andaman and Nicobar Islands", "North and Middle Andaman|South Andaman|Nicobars"),
    "CH": ("Chandigarh", "Chandigarh"),
    "DH": ("Dadra and Nagar Haveli and Daman and Diu", "Dadra and Nagar Haveli|Daman|Diu"),
    "DL": ("Delhi", "Central Delhi|South Delhi|New Delhi|East Delhi|West Delhi"),
    "JK": ("Jammu and Kashmir", "Jammu|Srinagar|Anantnag|Baramulla|Kathua"),
    "LA": ("Ladakh", "Leh|Kargil"),
    "LD": ("Lakshadweep", "Lakshadweep"),
    "PY": ("Puducherry", "Puducherry|Karaikal|Mahe|Yanam"),
}

# These are local demonstration measures, not official scheme reporting definitions.
EXTRA = {
    "PMUY": ("Pradhan Mantri Ujjwala Yojana", "Ministry of Petroleum and Natural Gas", "Clean Energy", "household", "LPG connection", "Eligible households without an LPG connection"),
    "SBM-G": ("Swachh Bharat Mission - Gramin", "Ministry of Jal Shakti", "Water & Sanitation", "household", "Toilet access", "Eligible rural households without sanitation access"),
    "PMJDY": ("Pradhan Mantri Jan Dhan Yojana", "Ministry of Finance", "Financial Inclusion", "person", "Basic bank account", "Eligible unbanked adults"),
    "PM-JAY": ("Ayushman Bharat PM-JAY", "Ministry of Health and Family Welfare", "Healthcare", "family", "Health protection", "Eligible families in the pilot register"),
}
SOURCE = "SYNTHETIC_EXPANSION"


def _number(key: str, span: int) -> int:
    return int.from_bytes(sha256(key.encode()).digest()[:4], "big") % span


def expand_demo(db: Session) -> None:
    """Backfill seeded databases without modifying reported or reviewed values."""
    legacy = db.query(Observation.scheme_id, Observation.geography_lgd_code).filter(
        Observation.source_id == "SYNTHETIC_SEED",
        Observation.dataset_version == "v1.0",
        Observation.period == "2025-Q4",
    ).all()
    if not legacy:
        return
    original = {scheme for scheme, _ in legacy}
    original_codes = {code for _, code in legacy}
    locations = {geo.lgd_code: geo for geo in db.query(Geography)}
    districts = [
        geo for geo in locations.values()
        if geo.level == "DISTRICT" and geo.lgd_code in original_codes
    ]
    pending_states = []
    pending_districts = []
    for state, (name, names) in REGIONS.items():
        if state not in locations:
            pending_states.append(Geography(lgd_code=state, name=name, level="STATE", state_code=state, parent_lgd_code="IND"))
        elif locations[state].name != name or locations[state].level != "STATE":
            continue
        for index, district in enumerate(names.split("|"), start=1):
            code = f"DEMO-{state}-{index:02d}"
            geo = locations.get(code)
            if geo is None:
                geo = Geography(lgd_code=code, name=district, level="DISTRICT", state_code=state, parent_lgd_code=state)
                pending_districts.append(geo)
            if geo.level == "DISTRICT" and geo.name == district and geo.state_code == state:
                districts.append(geo)
    db.add_all(pending_states)
    db.flush()
    db.add_all(pending_districts)
    db.flush()

    for scheme_id, (name, ministry, sector, unit, benefit, population) in EXTRA.items():
        kpi_id = scheme_id.replace("-", "_") + "_REACH_PCT"
        if db.get(Scheme, scheme_id) or db.get(KPI, kpi_id):
            continue
        db.add(Scheme(
            scheme_id=scheme_id, scheme_name=f"{name} (Synthetic)", ministry=ministry,
            sector=sector, benefit_type=benefit, target_population=population,
            objective=f"Track {benefit.lower()} among the synthetic eligible group.",
            beneficiary_unit=unit, saturation_threshold_pct=95, source_system=SOURCE,
        ))
        db.add(KPI(
            kpi_id=kpi_id, kpi_name=f"{benefit} coverage (%)", category="OUTPUT",
            unit="%", periodicity="QUARTERLY", beneficiary_unit=unit,
            numerator_definition=f"{population} receiving {benefit.lower()}",
            denominator_definition=population,
        ))
        db.flush()
        db.add(SchemeKPI(scheme_id=scheme_id, kpi_id=kpi_id, construct_slot="coverage", weight=1, is_primary=True))
    db.flush()

    additions = {
        item.scheme_id for item in db.query(Scheme).filter_by(source_system=SOURCE)
        if item.scheme_id in EXTRA
    }
    existing = set(db.query(Observation.scheme_id, Observation.geography_lgd_code).filter(
        Observation.period == "2025-Q4", Observation.scheme_id.in_(original | additions),
    ).all())
    mappings = db.query(SchemeKPI).filter_by(is_primary=True).order_by(SchemeKPI.scheme_id).all()
    generated = []
    for mapping in mappings:
        scheme = mapping.scheme_id
        if scheme not in original | additions:
            continue
        for district in districts:
            code = district.lgd_code
            if (scheme, code) in existing:
                continue
            existing.add((scheme, code))
            # Independent scheme variation plus a shared location component.
            key = f"{code}:{scheme}"
            rate = 46 + _number(code, 22) + _number(key, 31)
            eligible = 1200 + _number(key + ":base", 17000)
            reached = round(rate * eligible / 100)
            generated.append(dict(
                scheme_id=scheme, kpi_id=mapping.kpi_id, geography_lgd_code=code,
                period="2025-Q4", periodicity="QUARTERLY", unit="%",
                value=round(100 * reached / eligible, 2), numerator_value=reached,
                denominator_value=eligible, source_id=SOURCE, dataset_version="geo-v2",
                quality_status="VALID",
            ))
    if generated:
        db.execute(Observation.__table__.insert(), generated)
