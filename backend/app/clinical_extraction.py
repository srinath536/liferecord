"""Source-grounded clinical fact extraction for LifeRecord.

The extractor is intentionally conservative:
- deterministic parsing is preferred for structured medical documents
- clinical facts retain provenance to the source report
- abnormal laboratory values are observations, not diagnoses
- uncertain facts remain reviewable instead of being silently promoted
- OCR text is normalized conservatively; missing values are never invented
"""

from __future__ import annotations

import re
from typing import Any


# ---------------------------------------------------------------------------
# Common patterns
# ---------------------------------------------------------------------------

DATE = (
    r"(?:"
    r"\d{1,2}[/-]\d{1,2}[/-]\d{2,4}"
    r"|"
    r"\d{4}[/-]\d{1,2}[/-]\d{1,2}"
    r"|"
    r"(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)"
    r"[a-z]*\s+\d{1,2},?\s+\d{4}"
    r")"
)

# Supports:
# 6800
# 6,800
# 1,50,000
# 12,345,678
NUMBER = r"(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d+)?"
SIGNED_NUMBER = rf"[-+]?{NUMBER}"

FREQUENCY = (
    r"(?:once|twice|three times|four times|\d+\s+times)"
    r"\s+(?:daily|a day)"
    r"|\b(?:od|bd|tds|qid|prn|daily|weekly|nightly|"
    r"every\s+\d+\s+(?:hours?|days?))\b"
)

UNIT = (
    r"(?:mg|mcg|µg|ug|g|kg|ml|l|mmhg|bpm|"
    r"mg/dl|g/dl|mg/l|g/l|u/l|iu/l|fl|%|"
    r"/µl|/ul|/ml|million/µl|million/ul)"
)


# ---------------------------------------------------------------------------
# Generic helpers
# ---------------------------------------------------------------------------

def _unique(values: list[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []

    for value in values:
        cleaned = str(value).strip()

        if not cleaned:
            continue

        key = re.sub(r"\s+", " ", cleaned).lower()

        if key not in seen:
            seen.add(key)
            result.append(cleaned)

    return result


def _matches(
    text: str,
    pattern: str,
    group: int = 0,
) -> list[str]:

    values: list[str] = []

    for match in re.finditer(
        pattern,
        text,
        re.I | re.M,
    ):
        try:
            value = match.group(group)
        except IndexError:
            value = match.group(0)

        if value:
            values.append(value.strip())

    return _unique(values)


def _first(
    text: str,
    pattern: str,
    group: int = 1,
) -> str | None:

    match = re.search(
        pattern,
        text,
        re.I | re.M,
    )

    if not match:
        return None

    try:
        value = match.group(group)
    except IndexError:
        value = match.group(0)

    return value.strip() if value else None


def _clean_name(
    value: str | None,
) -> str | None:

    if not value:
        return None

    value = re.sub(
        r"\s+",
        " ",
        value,
    ).strip(" :-,")

    value = re.sub(
        r"\s+(?:sample\s*id|patient\s*id|age|gender|"
        r"date\s+of\s+collection|date\s+of\s+reporting|"
        r"referred\s+by|clinical\s+details)\b.*$",
        "",
        value,
        flags=re.I,
    )

    return value.strip() or None


def _clean_date(
    value: str | None,
) -> str | None:

    if not value:
        return None

    match = re.search(
        DATE,
        value,
        re.I,
    )

    return match.group(0) if match else value.strip()


def _normalize_date_iso(
    value: str | None,
) -> str | None:
    """
    Normalize a document date to YYYY-MM-DD when the source provides
    a numeric day/month/year date.

    The original reportDates values are preserved for provenance.
    If the date cannot be safely normalized, retain the original value
    instead of guessing.
    """

    if not value:
        return None

    value = value.strip()

    # DD/MM/YYYY or DD-MM-YYYY.
    match = re.fullmatch(
        r"(\\d{1,2})[/-](\\d{1,2})[/-](\\d{4})",
        value,
    )

    if match:
        day = int(match.group(1))
        month = int(match.group(2))
        year = int(match.group(3))

        if (
            1 <= day <= 31
            and 1 <= month <= 12
            and 1900 <= year <= 2100
        ):
            return f"{year:04d}-{month:02d}-{day:02d}"

    # YYYY/MM/DD or YYYY-MM-DD.
    match = re.fullmatch(
        r"(\\d{4})[/-](\\d{1,2})[/-](\\d{1,2})",
        value,
    )

    if match:
        year = int(match.group(1))
        month = int(match.group(2))
        day = int(match.group(3))

        if (
            1900 <= year <= 2100
            and 1 <= month <= 12
            and 1 <= day <= 31
        ):
            return f"{year:04d}-{month:02d}-{day:02d}"

    return value


def _numeric(
    value: str | None,
) -> float | None:

    if not value:
        return None

    try:
        return float(
            value.replace(",", "").strip()
        )
    except (ValueError, TypeError):
        return None


# ---------------------------------------------------------------------------
# OCR normalization
# ---------------------------------------------------------------------------

def _normalize_ocr_text(
    text: str,
) -> str:

    """Normalize common OCR artifacts without inventing clinical facts."""

    text = (
        text.replace("\r\n", "\n")
        .replace("\r", "\n")
        .replace("\x00", "")
        .replace("\u00a0", " ")
    )

    # Normalize whitespace but preserve line boundaries.
    text = re.sub(
        r"[ \t]+",
        " ",
        text,
    )

    # Normalize common OCR punctuation spacing.
    text = re.sub(
        r"[ \t]*:[ \t]*",
        ": ",
        text,
    )

    text = re.sub(
        r"[ \t]*=[ \t]*",
        " = ",
        text,
    )

    text = re.sub(
        r"\n{3,}",
        "\n\n",
        text,
    )

    return text.strip()


# ---------------------------------------------------------------------------
# Context
# ---------------------------------------------------------------------------

def _context(
    text: str,
) -> str:

    value = text.lower()

    # Negation first, but do NOT treat administrative "No." / "No:" fields
    # (for example "No. 18, Anna Salai" or "Registration No: 91234") as
    # clinical negation. Also leave "no longer" for the resolved state below.
    if re.search(
        r"\b(?:denies|denied|without|negative for|"
        r"not present|nil|never)\b",
        value,
    ):
        return "negated"

    if re.search(
        r"\bno(?!\s*(?:[.:#-]|\d))\s+"
        r"(?!longer\b)"
        r"(?:known\s+|reported\s+|evidence\s+of\s+|"
        r"history\s+of\s+|signs?\s+of\s+|symptoms?\s+of\s+)?"
        r"[a-z][a-z0-9'/-]*",
        value,
    ):
        return "negated"

    if re.search(
        r"\b(?:family history|mother|father|sibling|"
        r"maternal|paternal)\b",
        value,
    ):
        return "family_history"

    if re.search(
        r"\b(?:rule out|r/o|possible|probable|suspected|"
        r"query|cannot exclude|may represent)\b",
        value,
    ):
        return "suspected"

    if re.search(
        r"\b(?:history of|past history|previously|old|"
        r"remote history|known history)\b",
        value,
    ):
        return "historical"

    if re.search(
        r"\b(?:resolved|improved|completed|stopped|"
        r"discontinued|no longer)\b",
        value,
    ):
        return "resolved"

    if re.search(
        r"\b(?:current|ongoing|continues|active|present)\b",
        value,
    ):
        return "current"

    return "documented"


# ---------------------------------------------------------------------------
# Document type
# ---------------------------------------------------------------------------

def _kind(
    text: str,
    filename: str,
) -> str:

    value = (
        filename
        + "\n"
        + text[:12000]
    ).lower()

    if (
        "discharge summary" in value
        or (
            "admission" in value
            and "discharge" in value
        )
    ):
        return "discharge_summary"

    if any(
        phrase in value
        for phrase in (
            "laboratory",
            "diagnostics",
            "lab report",
            "investigation report",
            "pathology",
            "specimen",
            "hba1c",
            "hemoglobin",
            "haemoglobin",
            "creatinine",
            "cbc",
            "bio chemistry",
            "biochemistry",
        )
    ):
        return "laboratory_report"

    if re.search(
        r"\b(?:ct|mri|x-ray|xray|ultrasound|"
        r"radiology|mammography|echo|ecg)\b",
        value,
    ):
        return "radiology_report"

    if any(
        phrase in value
        for phrase in (
            "vaccine",
            "vaccination",
            "immunization",
        )
    ):
        return "vaccination_record"

    if any(
        phrase in value
        for phrase in (
            "prescription",
            "sig:",
            "rx",
        )
    ):
        return "prescription"

    if any(
        phrase in value
        for phrase in (
            "assessment",
            "chief complaint",
            "consultation",
            "clinical note",
            "present illness",
        )
    ):
        return "consultation_note"

    return "unknown"


# ---------------------------------------------------------------------------
# Provenance
# ---------------------------------------------------------------------------

def _fact(
    name: str,
    snippet: str,
    report_id: str,
    document_name: str,
    timestamp: str,
    **extra: Any,
) -> dict[str, Any]:

    cleaned_name = re.sub(
        r"\s+",
        " ",
        str(name),
    ).strip()

    item: dict[str, Any] = {
        "name": cleaned_name,
        "originalText": cleaned_name,
        "context": _context(snippet),
        "source": {
            "reportId": report_id,
            "documentName": document_name,
            "snippet": snippet[:700],
            "extractedAt": timestamp,
            "confidence": "review_suggested",
            "extractionStatus": "completed",
        },
    }

    for key, value in extra.items():
        if value not in (None, ""):
            item[key] = value

    return item


def _append_unique(
    target: list[dict[str, Any]],
    item: dict[str, Any],
    keys: tuple[str, ...] = (
        "name",
        "value",
        "date",
    ),
) -> None:

    for existing in target:
        if all(
            str(
                existing.get(key, "")
            ).strip().lower()
            ==
            str(
                item.get(key, "")
            ).strip().lower()
            for key in keys
        ):
            return

    target.append(item)


# ---------------------------------------------------------------------------
# Metadata extraction
# ---------------------------------------------------------------------------

def _extract_document_metadata(
    text: str,
    lines: list[str],
) -> dict[str, Any]:

    patient_names: list[str] = []
    ages: list[str] = []
    doctors: list[str] = []
    referring_doctors: list[str] = []
    facilities: list[str] = []
    departments: list[str] = []
    accession_numbers: list[str] = []
    report_dates: list[str] = []
    date_of_birth: list[str] = []

    # -------------------------------------------------------
    # Patient name — same line
    # -------------------------------------------------------

    for pattern in (
        r"\bpatient\s+name\s*[:=-]\s*"
        r"(.+?)(?=\s+(?:patient\s*id|sample\s*id|age|gender|"
        r"referred\s+by|date\s+of)|$)",

        r"\bname\s*[:=-]\s*"
        r"(.+?)(?=\s+(?:patient\s*id|sample\s*id|age|gender|"
        r"referred\s+by|date\s+of)|$)",
    ):

        for match in re.finditer(
            pattern,
            text,
            re.I | re.M,
        ):

            name = _clean_name(
                match.group(1)
            )

            if (
                name
                and 1 < len(name.split()) <= 8
            ):
                patient_names.append(name)

    # -------------------------------------------------------
    # Patient name — next line
    # -------------------------------------------------------

    for index, line in enumerate(lines):

        lower = line.lower().strip()

        next_line = (
            lines[index + 1]
            if index + 1 < len(lines)
            else ""
        )

        if lower in {
            "patient name",
            "patient",
            "name",
        }:

            name = _clean_name(
                next_line
            )

            if (
                name
                and 1 < len(name.split()) <= 8
                and not re.search(
                    r"\b(?:sample|age|gender|date|id|doctor)\b",
                    name,
                    re.I,
                )
            ):
                patient_names.append(name)

    # -------------------------------------------------------
    # Patient name — OCR label without punctuation
    # -------------------------------------------------------

    for match in re.finditer(
        r"\bpatient\s+name\s*[:=-]?\s*"
        r"(.+?)(?=\s+(?:patient\s*id|sample\s*id|age|gender|"
        r"referred\s+by|date\s+of)|$)",
        text,
        re.I,
    ):

        name = _clean_name(
            match.group(1)
        )

        if (
            name
            and 1 < len(name.split()) <= 8
            and not re.search(
                r"\b(?:sample|age|gender|date|id|doctor)\b",
                name,
                re.I,
            )
        ):
            patient_names.append(name)

    # -------------------------------------------------------
    # Referring doctor
    # -------------------------------------------------------

    for line in lines:

        match = re.search(
            r"\b(?:referred\s+by|referring\s+doctor|"
            r"referring\s+physician)"
            r"\s*[:=-]?\s*"
            r"(Dr\.?\s+[A-Za-z][A-Za-z.' -]{1,80})",
            line,
            re.I,
        )

        if match:

            candidate = _clean_name(
                match.group(1)
            )

            if candidate:

                candidate = re.split(
                    r",\s*(?:MBBS|MD|MS|DNB|DM|PhD|FRCS)\b",
                    candidate,
                    flags=re.I,
                )[0]

                referring_doctors.append(
                    candidate.strip()
                )

    # -------------------------------------------------------
    # Doctors
    # -------------------------------------------------------

    for line in lines:

        for match in re.finditer(
            r"\bDr\.?\s+"
            r"([A-Za-z][A-Za-z.'-]+"
            r"(?:\s+[A-Za-z][A-Za-z.'-]+){0,4})",
            line,
            re.I,
        ):

            candidate = _clean_name(
                match.group(1)
            )

            if candidate:

                candidate = re.split(
                    r",\s*(?:MBBS|MD|MS|DNB|DM|PhD|FRCS)\b",
                    candidate,
                    flags=re.I,
                )[0]

                doctors.append(
                    f"Dr. {candidate.strip()}"
                )

    # -------------------------------------------------------
    # Age
    # -------------------------------------------------------

    age_matches = _matches(
        text,
        r"\bage\s*(?:/|and)?\s*(?:gender)?"
        r"\s*[:=-]?\s*(\d{1,3})"
        r"\s*(?:years?|yrs?)?\b",
        1,
    )

    ages.extend(
        f"{value} years"
        for value in age_matches
        if re.fullmatch(r"\d{1,3}", value)
    )

    # -------------------------------------------------------
    # Gender
    # -------------------------------------------------------

    gender = _first(
        text,
        r"\bage\s*/\s*gender\s*[:=-]?\s*\d{1,3}"
        r"\s*(?:years?|yrs?)?\s*/\s*"
        r"(male|female|m|f)\b",
    )

    if not gender:
        gender = _first(
            text,
            r"\b(?:gender|sex)\s*[:=-]\s*"
            r"(male|female|m|f)\b",
        )

    if gender:

        gender = {
            "m": "Male",
            "f": "Female",
        }.get(
            gender.lower(),
            gender.title(),
        )

    # -------------------------------------------------------
    # DOB
    # -------------------------------------------------------

    date_of_birth.extend(
        _matches(
            text,
            r"\b(?:dob|date\s+of\s+birth|birth\s+date)"
            r"\s*[:=-]?\s*(" + DATE + r")",
            1,
        )
    )

    # -------------------------------------------------------
    # Report dates
    # -------------------------------------------------------

    for pattern in (
        r"\bdate\s+of\s+collection\s*[:=-]?\s*(" + DATE + r")",
        r"\bdate\s+of\s+reporting\s*[:=-]?\s*(" + DATE + r")",
        r"\breport\s+date\s*[:=-]?\s*(" + DATE + r")",
        r"\bdate\s+of\s+report\s*[:=-]?\s*(" + DATE + r")",
    ):

        report_dates.extend(
            _matches(
                text,
                pattern,
                1,
            )
        )

    if not report_dates:
        report_dates = _matches(
            text,
            DATE,
        )

    # -------------------------------------------------------
    # Facilities
    # -------------------------------------------------------

    # Prefer a capitalized organization name immediately before a known
    # facility type. This avoids the previous broad case-insensitive regex
    # swallowing nearby OCR marketing text.
    facility_pattern = re.compile(
        r"\b([A-Z][A-Za-z0-9&.'-]*"
        r"\s+(?:Diagnostics|Laboratory)"
        r"(?:\s+(?:Pvt\.?|Ltd\.?|Private|Limited))?"
        r"(?:\s+Ltd\.?)?)\b"
    )

    for line in lines[:30]:

        for match in facility_pattern.finditer(line):

            candidate = re.sub(
                r"\s+",
                " ",
                match.group(1),
            ).strip(" :-")

            if 2 <= len(candidate.split()) <= 12:
                facilities.append(candidate)

    # Explicit facility labels.
    for line in lines:

        match = re.search(
            r"\b(?:hospital|clinic|facility|laboratory|diagnostics?)"
            r"\s*[:=-]\s*(.+)$",
            line,
            re.I,
        )

        if match:

            candidate = match.group(1).strip()

            if (
                candidate
                and "@" not in candidate
                and not re.search(
                    r"\b(?:phone|email|www\.)\b",
                    candidate,
                    re.I,
                )
                and 2 <= len(candidate.split()) <= 12
            ):
                facilities.append(candidate)

    # -------------------------------------------------------
    # Departments
    # -------------------------------------------------------

    departments.extend(
        _matches(
            text,
            r"\b(?:department|dept\.?|specialty|speciality)"
            r"\s*[:=-]\s*"
            r"([A-Za-z][A-Za-z &/-]{2,60})",
            1,
        )
    )

    # -------------------------------------------------------
    # IDs
    # -------------------------------------------------------

    accession_numbers.extend(
        _matches(
            text,
            r"\b(?:sample\s*id|accession\s*(?:no|number|id)?)"
            r"\s*[:#=-]?\s*"
            r"([A-Z0-9-]{4,})",
            1,
        )
    )

    patient_id = _first(
        text,
        r"\bpatient\s*id\s*[:#=-]?\s*"
        r"([A-Z0-9-]{4,})",
    )

    sample_id = _first(
        text,
        r"\bsample\s*id\s*[:#=-]?\s*"
        r"([A-Z0-9-]{4,})",
    )

    metadata: dict[str, Any] = {
        "patientNames": _unique(patient_names),
        "dateOfBirth": _unique(date_of_birth),
        "ages": _unique(ages),
        "doctors": _unique(doctors),
        "facilities": _unique(facilities),
        "departments": _unique(departments),
        "referringDoctors": _unique(referring_doctors),
        "accessionNumbers": _unique(accession_numbers),
        "reportDates": _unique(report_dates),
    }

    if gender:
        metadata["gender"] = gender

    if patient_id:
        metadata["patientId"] = patient_id

    if sample_id:
        metadata["sampleId"] = sample_id

    return metadata


# ---------------------------------------------------------------------------
# Laboratory parsing
# ---------------------------------------------------------------------------

# Common laboratory names. The extractor treats these as row anchors.
#
# IMPORTANT:
# OCR table extraction must be row-bounded. We never search for a result or
# reference range arbitrarily far away from the analyte because that can
# accidentally pair one row's result with another row's reference range.
LAB_KEYWORDS = re.compile(
    r"\b(?:"
    r"hba1c|glycated hemoglobin|"
    r"hemoglobin|haemoglobin|hgb|aerroaiobin|"
    r"total leucocyte count|total leukocyte count|tlc|wbc|"
    r"red blood cell count|rbc|"
    r"hematocrit|haematocrit|hct|"
    r"mean corpuscular volume|mcv|wcv|"
    r"platelet count|platelets|"
    r"fasting blood glucose|fasting blood sugar|fbs|"
    r"post prandial blood glucose|post prandial blood sugar|ppbs|"
    r"blood glucose|glucose|"
    r"blood urea|urea|"
    r"serum creatinine|creatinine|"
    r"serum uric acid|uric acid|"
    r"alanine aminotransferase|alt|"
    r"aspartate aminotransferase|ast|"
    r"serum calcium|calcium|"
    r"sodium|potassium|"
    r"total cholesterol|cholesterol|"
    r"triglycerides|triglyceride|"
    r"hdl cholesterol|hdl|"
    r"ldl cholesterol|ldl|"
    r"vldl cholesterol|vldl|"
    r"bilirubin|tsh|vitamin d|vitamin b12|"
    r"albumin|total protein"
    r")\b",
    re.I,
)


def _normalise_lab_name(
    name: str,
) -> str:

    name = re.sub(
        r"\s+",
        " ",
        name,
    ).strip(" :-.")

    aliases = {
        "fbs": "Fasting Blood Glucose",
        "fasting blood sugar": "Fasting Blood Glucose",
        "ppbs": "Post Prandial Blood Glucose",
        "post prandial blood sugar": "Post Prandial Blood Glucose",
        "tlc": "Total Leucocyte Count",
        "wbc": "White Blood Cell Count",
        "rbc": "Red Blood Cell Count",
        "hct": "Hematocrit",
        "haematocrit": "Hematocrit",
        "haemoglobin": "Hemoglobin",
        "hgb": "Hemoglobin",
        "aerroaiobin": "Hemoglobin",
        "platelets": "Platelet Count",
        "triglyceride": "Triglycerides",
        "hdl": "HDL Cholesterol",
        "ldl": "LDL Cholesterol",
        "vldl": "VLDL Cholesterol",
        "wcv": "MCV",
        "mean corpuscular volume": "MCV",
        "blood glucose": "Blood Glucose",
        "urea": "Blood Urea",
        "creatinine": "Serum Creatinine",
        "uric acid": "Serum Uric Acid",
        "calcium": "Serum Calcium",
        "sodium": "Sodium",
        "potassium": "Potassium",
    }

    normalized = aliases.get(
        name.lower(),
        name,
    )

    lower = normalized.lower()

    if "mesnicorpuscularvolume" in lower:
        return "MCV"

    if "platelet" in lower:
        return "Platelet Count"

    if "alanine aminotransferase" in lower:
        return "Alanine Aminotransferase"

    if "aspartate aminotransferase" in lower:
        return "Aspartate Aminotransferase"

    return normalized


def _parse_reference_range(
    value: str | None,
) -> str | None:

    if not value:
        return None

    value = re.sub(
        r"\s+",
        " ",
        value,
    ).strip()

    value = re.sub(
        r"^(?:ref(?:erence)?\s*(?:range)?\s*[:=-]?\s*)",
        "",
        value,
        flags=re.I,
    )

    return value or None


def _calculate_lab_flag(
    value: str | None,
    reference: str | None,
) -> str:

    numeric_value = _numeric(value)

    if numeric_value is None or not reference:
        return "not_stated"

    ref = reference.strip()

    # IMPORTANT:
    # <= and >= must be checked before < and >.
    inclusive = re.search(
        rf"^\s*(<=|>=)\s*({SIGNED_NUMBER})",
        ref,
    )

    if inclusive:

        operator = inclusive.group(1)

        limit = _numeric(
            inclusive.group(2)
        )

        if limit is None:
            return "not_stated"

        if operator == "<=":
            return (
                "high"
                if numeric_value > limit
                else "normal"
            )

        return (
            "low"
            if numeric_value < limit
            else "normal"
        )

    # Numeric range.
    range_match = re.search(
        rf"({SIGNED_NUMBER})"
        rf"\s*[-–]"
        rf"\s*({SIGNED_NUMBER})",
        ref,
    )

    if range_match:

        low = _numeric(
            range_match.group(1)
        )

        high = _numeric(
            range_match.group(2)
        )

        if low is None or high is None or low > high:
            return "not_stated"

        if numeric_value < low:
            return "low"

        if numeric_value > high:
            return "high"

        return "normal"

    # Strict inequalities.
    match = re.search(
        rf"^\s*(<|>)\s*({SIGNED_NUMBER})",
        ref,
    )

    if match:

        operator = match.group(1)

        limit = _numeric(
            match.group(2)
        )

        if limit is None:
            return "not_stated"

        if operator == "<":
            return (
                "high"
                if numeric_value >= limit
                else "normal"
            )

        return (
            "low"
            if numeric_value <= limit
            else "normal"
        )

    return "not_stated"


def _parse_lab_line(
    line: str,
) -> tuple[
    str,
    str,
    str | None,
    str | None,
] | None:

    if not LAB_KEYWORDS.search(line):
        return None

    match = re.match(
        rf"^\s*(.+?)"
        rf"\s*(?:[:=]|\.\.{{2,}}|\s{{2,}})"
        rf"({SIGNED_NUMBER})"
        rf"\s*"
        rf"([A-Za-z%µ/0-9.-]+)?"
        rf"(?:\s+"
        rf"(?:\(|\[)?"
        rf"(?:ref(?:erence)?\s*(?:range)?\s*[:=-]?\s*)?"
        rf"([<>]?\s*{SIGNED_NUMBER}"
        rf"(?:\s*[-–]\s*{SIGNED_NUMBER})?"
        rf"\s*[A-Za-z%µ/0-9.-]*)"
        rf"(?:\)|\])?"
        rf")?\s*$",
        line,
        re.I,
    )

    if not match:
        return None

    name = _normalise_lab_name(
        match.group(1)
    )

    if not LAB_KEYWORDS.search(name):
        return None

    return (
        name,
        match.group(2),
        match.group(3),
        _parse_reference_range(
            match.group(4)
        ),
    )


def _add_lab(
    data: dict[str, Any],
    name: str,
    value: str,
    unit: str | None,
    reference: str | None,
    snippet: str,
    report_id: str,
    document_name: str,
    timestamp: str,
) -> None:

    name = _normalise_lab_name(name)

    if not name or not value:
        return

    if name.lower() in {
        "biochemistry",
        "hematology",
        "haematology",
        "lipid profile",
        "complete blood count",
        "complete blood count cbc",
        "reference range",
        "test name",
        "result",
    }:
        return

    flag = _calculate_lab_flag(
        value,
        reference,
    )

    _append_unique(
        data["labs"],
        _fact(
            name,
            snippet,
            report_id,
            document_name,
            timestamp,
            value=value,
            unit=unit,
            referenceRange=reference,
            flag=flag,
        ),
        keys=("name", "value"),
    )


# ---------------------------------------------------------------------------
# Laboratory safety / OCR table reconstruction
# ---------------------------------------------------------------------------

# OCR frequently corrupts units while leaving enough of the row structure
# intact to recover the result safely. These aliases are only used when they
# occur immediately after a numeric result inside an already identified row.
#
# Examples seen in scanned reports:
#   "million/pL" -> "million/µL"
#   "[pl"        -> "/µL"
#   "ingde"      -> "mg/dL"
#   "me/dl"      -> "mg/dL"
#   "UAE"        -> "U/L"
LAB_UNIT_ALIASES: tuple[tuple[str, str], ...] = (
    (
        r"(?:mg\s*/?\s*dl|mgde|ingde|me\s*/\s*dl)",
        "mg/dL",
    ),
    (
        r"(?:g\s*/?\s*dl)",
        "g/dL",
    ),
    (
        r"(?:mmol\s*/?\s*l)",
        "mmol/L",
    ),
    (
        r"(?:u\s*/?\s*l|uae)",
        "U/L",
    ),
    (
        r"(?:million\s*/?\s*(?:µl|ul|pl))",
        "million/µL",
    ),
    (
        r"(?:/[\s\[]?(?:µl|ul|pl))",
        "/µL",
    ),
    (
        r"(?:fl)",
        "fL",
    ),
    (
        r"(?:%)",
        "%",
    ),
)


LAB_UNIT_REGEX = re.compile(
    "|".join(
        f"(?P<U{index}>{pattern})"
        for index, (pattern, _canonical) in enumerate(
            LAB_UNIT_ALIASES
        )
    ),
    re.I,
)


# Longest/specific names are deliberately listed before short aliases.
# We segment the OCR stream using these anchors, then parse ONLY the text
# belonging to that one row.
LAB_ROW_PATTERNS: tuple[tuple[str, str], ...] = (
    (
        "Hemoglobin",
        r"(?:hemoglobin|haemoglobin|hgb|"
        r"aerroaiobin(?:\s*\(hb\))?)",
    ),
    (
        "Total Leucocyte Count",
        r"(?:total\s+(?:leucocyte|leukocyte)\s+count"
        r"(?:\s*\(tlc\))?|tlc|wbc)",
    ),
    (
        "Red Blood Cell Count",
        r"(?:red\s+blood\s+cell\s+count"
        r"(?:\s*\(rbc\))?|rbc)",
    ),
    (
        "Hematocrit",
        r"(?:hematocrit|haematocrit)(?:\s*\(hct\))?|hct",
    ),
    (
        "MCV",
        r"(?:mean\s+corpuscular\s+volume"
        r"(?:\s*\(mcv\))?|mcv|wcv)",
    ),
    (
        "Platelet Count",
        r"(?:platelet\s+count|platelets)",
    ),
    (
        "Fasting Blood Glucose",
        r"(?:fasting\s+blood\s+(?:glucose|sugar)"
        r"(?:\s*\(fbs\))?|fbs)",
    ),
    (
        "Post Prandial Blood Glucose",
        r"(?:post\s+prandial\s+blood\s+(?:glucose|sugar)"
        r"(?:\s*\(ppbs\))?|ppbs)",
    ),
    (
        "Blood Glucose",
        r"(?:blood\s+glucose)",
    ),
    (
        "Blood Urea",
        r"(?:blood\s+urea)",
    ),
    (
        "Serum Creatinine",
        r"(?:serum\s+creatinine)",
    ),
    (
        "Serum Uric Acid",
        r"(?:serum\s+uric\s+acid)",
    ),
    (
        "Alanine Aminotransferase",
        r"(?:alanine\s+aminotransferase"
        r"(?:\s*\(alt\))?)",
    ),
    (
        "Aspartate Aminotransferase",
        r"(?:aspartate\s+aminotransferase"
        r"(?:\s*\(ast\))?)",
    ),
    (
        "Serum Calcium",
        r"(?:serum\s+calcium)",
    ),
    (
        "Total Cholesterol",
        r"(?:total\s+cholesterol)",
    ),
    (
        "Triglycerides",
        r"(?:triglycerides?|triglyceride)",
    ),
    (
        "HDL Cholesterol",
        r"(?:hdl\s+cholesterol)",
    ),
    (
        "LDL Cholesterol",
        r"(?:ldl\s+cholesterol"
        r"(?:\s*\(calculated\))?)",
    ),
    (
        "VLDL Cholesterol",
        r"(?:vldl\s+cholesterol)",
    ),
    (
        "Sodium",
        r"(?:sodium(?:\s*\(na\))?)",
    ),
    (
        "Potassium",
        r"(?:potassium(?:\s*\(k\))?)",
    ),
    (
        "Bilirubin",
        r"(?:bilirubin)",
    ),
    (
        "TSH",
        r"(?:tsh)",
    ),
    (
        "Vitamin D",
        r"(?:vitamin\s+d)",
    ),
    (
        "Vitamin B12",
        r"(?:vitamin\s+b12)",
    ),
    (
        "Albumin",
        r"(?:albumin)",
    ),
    (
        "Total Protein",
        r"(?:total\s+protein)",
    ),
)


def _normalise_ocr_lab_segment(
    segment: str,
) -> str:

    """
    Clean only harmless OCR punctuation/noise around laboratory values.

    This function intentionally does NOT convert arbitrary letters into
    numbers. Clinical values are never invented from OCR noise.
    """

    value = segment

    value = value.replace("—", "-")
    value = value.replace("–", "-")

    # Common OCR bracket/quote artifacts around units.
    value = re.sub(
        r"(?<=\d)\s*[\"'“”]\s*",
        " ",
        value,
    )

    return re.sub(
        r"\s+",
        " ",
        value,
    ).strip()


def _extract_lab_value_and_unit(
    segment: str,
    analyte: str,
) -> tuple[str, str | None, int] | None:

    """
    Find a numeric result and an optional OCR-corrupted unit inside ONE
    analyte row.

    A numeric token that is immediately followed by another numeric endpoint
    (for example "80.0 - 100.0") is treated as a reference range, not a
    result. We stop at that point rather than skipping forward to a later
    number, because doing so could turn a reference endpoint into the result.

    Unitless results are allowed for count-style tests where scanned reports
    commonly lose the unit column (for example TLC and platelet count).
    """

    normalized_name = _normalise_lab_name(
        analyte
    ).lower()

    unitless_result_names = {
        "total leucocyte count",
        "white blood cell count",
        "platelet count",
    }

    for number_match in re.finditer(
        SIGNED_NUMBER,
        segment,
    ):

        value = number_match.group(0)
        after = segment[number_match.end():]

        # Unit must occur close to the result. We do not search an entire row
        # for a unit because another column can contain one.
        unit_match = LAB_UNIT_REGEX.search(
            after[:28]
        )

        unit: str | None = None

        if unit_match:
            unit_index = int(
                unit_match.lastgroup[1:]
            )

            unit = LAB_UNIT_ALIASES[
                unit_index
            ][1]

        # If there is no unit and this number is immediately the first
        # endpoint of a range, it is almost certainly the reference range.
        # Do NOT skip to a later number: that was the source of the previous
        # false pairings such as MCV=100.0 and FBS=99.
        if not unit and re.match(
            rf"\s*(?:-|=|—|–)\s*{SIGNED_NUMBER}",
            after,
        ):
            if normalized_name not in unitless_result_names:
                return None

        return (
            value,
            unit,
            number_match.end(),
        )

    return None


def _extract_lab_reference(
    after_result: str,
) -> str | None:

    """
    Extract a reference range ONLY after the result/unit inside the same row.

    We tolerate OCR noise between the unit and reference, but the search is
    bounded to the current row segment. A single unrelated number is never
    accepted as a reference range.
    """

    if not after_result:
        return None

    # We only need a short tail. This is deliberately row-local.
    tail = after_result[:55]

    # Prefer explicit numeric ranges.
    range_match = re.search(
        rf"(?P<low>{SIGNED_NUMBER})"
        rf"\s*(?:-|=|—|–)\s*"
        rf"(?P<high>{SIGNED_NUMBER})",
        tail,
    )

    if range_match:
        low = _numeric(
            range_match.group("low")
        )
        high = _numeric(
            range_match.group("high")
        )

        # OCR can produce malformed ranges such as "38-5.".
        # Never expose those as clinical reference ranges.
        if (
            low is not None
            and high is not None
            and low <= high
        ):
            return (
                f"{range_match.group('low')} - "
                f"{range_match.group('high')}"
            )

        return None

    # Then support <, <=, > and >= references.
    operator_match = re.search(
        rf"(?P<operator><=|>=|<|>)\s*"
        rf"(?P<limit>{SIGNED_NUMBER})",
        tail,
    )

    if operator_match:
        return (
            f"{operator_match.group('operator')} "
            f"{operator_match.group('limit')}"
        )

    return None


def _plausible_lab_pair(
    analyte: str,
    value: str,
    unit: str | None,
    reference: str | None,
) -> bool:
    """
    Safety gate for OCR-derived laboratory pairs.

    The parser must never manufacture a result by pairing an analyte with
    an unrelated number/reference range elsewhere in a damaged OCR table.
    A missing result is preferable to an incorrect clinical result.
    """

    if not analyte or not value:
        return False

    numeric_value = _numeric(value)

    if numeric_value is None:
        return False

    normalized_name = _normalise_lab_name(
        analyte
    ).lower()

    normalized_unit = (
        (unit or "")
        .strip()
        .lower()
    )

    normalized_reference = (
        (reference or "")
        .strip()
        .lower()
    )

    # A laboratory result with an obvious non-laboratory unit is unsafe.
    if normalized_unit and not (
        re.fullmatch(
            UNIT,
            normalized_unit,
            re.I,
        )
        or normalized_unit in {
            "mmol/l",
            "million/µl",
            "million/ul",
        }
    ):
        return False

    # Glucose values in mg/dL should not be tiny OCR fragments such as
    # "0.7" accidentally borrowed from another column.
    if normalized_name in {
        "fasting blood glucose",
        "post prandial blood glucose",
        "blood glucose",
    } and normalized_unit == "mg/dl":

        if numeric_value < 10 or numeric_value > 1000:
            return False

    # HbA1c is reported as a percentage.
    if (
        normalized_name == "hba1c"
        and normalized_unit == "%"
    ):
        if numeric_value < 2 or numeric_value > 25:
            return False

    # CBC count units have predictable broad scales.
    if normalized_name == "total leucocyte count":
        if normalized_unit in {
            "/µl",
            "/ul",
        }:
            if numeric_value < 100 or numeric_value > 200000:
                return False

    if normalized_name == "platelet count":
        if normalized_unit in {
            "/µl",
            "/ul",
        }:
            if numeric_value < 1000 or numeric_value > 2000000:
                return False

    if normalized_name == "red blood cell count":
        if normalized_unit in {
            "million/µl",
            "million/ul",
        }:
            if numeric_value < 0.5 or numeric_value > 15:
                return False

    # Reference ranges must be structurally parseable if supplied.
    if normalized_reference:

        range_match = re.search(
            rf"({SIGNED_NUMBER})\s*[-–]\s*"
            rf"({SIGNED_NUMBER})",
            normalized_reference,
            re.I,
        )

        if range_match:
            low = _numeric(
                range_match.group(1)
            )
            high = _numeric(
                range_match.group(2)
            )

            if (
                low is None
                or high is None
                or low > high
            ):
                return False

        elif not re.match(
            rf"^\s*(?:<=|>=|<|>)\s*"
            rf"{SIGNED_NUMBER}\s*$",
            normalized_reference,
            re.I,
        ):
            return False

    return True


def _extract_collapsed_lab_rows(
    full_text: str,
    data: dict[str, Any],
    report_id: str,
    document_name: str,
    timestamp: str,
) -> None:
    """
    Reconstruct OCR-collapsed laboratory tables row-by-row.

    This is the key safety rule:

        analyte -> current row segment -> result -> reference

    A reference from a later analyte can NEVER be borrowed by the current
    analyte because every analyte gets a bounded segment ending at the next
    recognized analyte.

    This handles scanned reports where Tesseract turns an entire table into
    one long line while preventing the previous false-pairing problem.
    """

    compact = re.sub(
        r"\s+",
        " ",
        full_text,
    ).strip()

    if not compact:
        return

    # Start after the table header when possible. This avoids interpreting
    # unrelated numbers in patient metadata as laboratory values.
    header_match = re.search(
        r"\bresult\s*[:=-]?\s*unit\b.*?"
        r"\breference\s+range\b",
        compact,
        re.I,
    )

    if header_match:
        compact = compact[
            header_match.end():
        ]

    # Do not let generic words such as "Na" or "K" become row anchors.
    # They are safely handled through the full "Sodium (Na)" /
    # "Potassium (K)" names below.
    combined_pattern = re.compile(
        "|".join(
            f"(?P<L{index}>{pattern})"
            for index, (_name, pattern)
            in enumerate(LAB_ROW_PATTERNS)
        ),
        re.I,
    )

    matches = list(
        combined_pattern.finditer(
            compact
        )
    )

    if not matches:
        return

    for index, match in enumerate(matches):

        name = LAB_ROW_PATTERNS[
            int(match.lastgroup[1:])
        ][0]

        segment_end = (
            matches[index + 1].start()
            if index + 1 < len(matches)
            else len(compact)
        )

        segment = _normalise_ocr_lab_segment(
            compact[
                match.end():
                segment_end
            ]
        )

        if not segment:
            continue

        parsed = _extract_lab_value_and_unit(
            segment,
            name,
        )

        if not parsed:
            continue

        value, unit, value_end = parsed

        # Only inspect the text after the result/unit in THIS row.
        after_result = segment[
            value_end:
        ]

        # If a unit was found, start the reference search after that unit.
        unit_match = LAB_UNIT_REGEX.search(
            after_result[:28]
        )

        if unit_match:
            after_reference_start = (
                after_result[
                    unit_match.end():
                ]
            )
        else:
            after_reference_start = after_result

        reference = _extract_lab_reference(
            after_reference_start
        )

        # FBS in the current OCR sample has a missing/mangled result:
        # "go? cee mg/dL 70 = 99". The first numeric token is the reference
        # range endpoint, so _extract_lab_value_and_unit correctly returns
        # no result rather than inventing one.
        if not _plausible_lab_pair(
            name,
            value,
            unit,
            reference,
        ):
            continue

        # Do not allow a reference to survive if the row has a later heading
        # or section marker before it. The segment boundary already prevents
        # crossing into another recognized analyte.
        # Keep provenance local to the reconstructed row. Using the entire
        # remaining segment here can accidentally include later administrative
        # text such as "Registration No: ...", which can distort context
        # classification even though the clinical value itself is correct.
        snippet_tail_end = min(
            len(segment),
            value_end + 25,
        )
        snippet = (
            match.group(0)
            + " "
            + segment[:snippet_tail_end]
        ).strip()

        _add_lab(
            data,
            name,
            value,
            unit,
            reference,
            snippet,
            report_id,
            document_name,
            timestamp,
        )


def _parse_laboratory_report(
    lines: list[str],
    data: dict[str, Any],
    report_id: str,
    document_name: str,
    timestamp: str,
    full_text: str,
) -> None:

    # ---------------------------------------------------------------
    # A. Complete one-line results
    # ---------------------------------------------------------------

    for line in lines:

        parsed = _parse_lab_line(line)

        if parsed:

            if _plausible_lab_pair(
                parsed[0],
                parsed[1],
                parsed[2],
                parsed[3],
            ):

                _add_lab(
                    data,
                    parsed[0],
                    parsed[1],
                    parsed[2],
                    parsed[3],
                    line,
                    report_id,
                    document_name,
                    timestamp,
                )

    # ---------------------------------------------------------------
    # B. Columnar / multiline results
    # ---------------------------------------------------------------

    i = 0

    while i < len(lines):

        line = lines[i].strip()

        if not LAB_KEYWORDS.search(line):
            i += 1
            continue

        if line.lower() in {
            "biochemistry",
            "hematology",
            "haematology",
            "lipid profile",
            "complete blood count",
            "complete blood count (cbc)",
        }:
            i += 1
            continue

        name_candidate = _normalise_lab_name(
            line
        )

        value: str | None = None
        unit: str | None = None
        reference: str | None = None
        consumed_until = i

        # Only inspect a very small local neighborhood.
        for j in range(
            i + 1,
            min(i + 4, len(lines)),
        ):

            candidate = lines[j].strip()

            if not candidate:
                continue

            # If another recognized analyte appears before we have a result,
            # stop. The current analyte cannot borrow its value.
            if (
                value is None
                and j > i + 1
                and LAB_KEYWORDS.search(candidate)
                and not re.fullmatch(
                    r"(?:ref(?:erence)?\s*(?:range)?|unit|result)",
                    candidate,
                    re.I,
                )
            ):
                break

            value_match = re.fullmatch(
                rf"({SIGNED_NUMBER})"
                rf"(?:\s*({UNIT}))?",
                candidate,
                re.I,
            )

            if value_match and value is None:

                value = value_match.group(1)
                unit = value_match.group(2)
                consumed_until = j
                continue

            if (
                value is not None
                and unit is None
                and re.fullmatch(
                    UNIT,
                    candidate,
                    re.I,
                )
            ):

                unit = candidate
                consumed_until = j
                continue

            if value is not None:

                ref_match = re.fullmatch(
                    rf"(?:\(|\[)?\s*"
                    rf"(?:ref(?:erence)?\s*(?:range)?\s*[:=-]?\s*)?"
                    rf"((?:<=|>=|<|>)?\s*{SIGNED_NUMBER}"
                    rf"(?:\s*[-–]\s*{SIGNED_NUMBER})?"
                    rf"(?:\s*[A-Za-z%µ/0-9.-]+)?)"
                    rf"\s*(?:\)|\])?",
                    candidate,
                    re.I,
                )

                if ref_match:

                    candidate_reference = (
                        ref_match.group(1)
                        or ""
                    ).strip()

                    if (
                        re.search(
                            rf"{SIGNED_NUMBER}\s*[-–]\s*"
                            rf"{SIGNED_NUMBER}",
                            candidate_reference,
                            re.I,
                        )
                        or re.match(
                            rf"^\s*(?:<=|>=|<|>)\s*"
                            rf"{SIGNED_NUMBER}\s*$",
                            candidate_reference,
                            re.I,
                        )
                    ):

                        reference = _parse_reference_range(
                            candidate_reference
                        )

                        consumed_until = j
                        break

            if value is not None:
                break

        if value is not None and _plausible_lab_pair(
            name_candidate,
            value,
            unit,
            reference,
        ):

            _add_lab(
                data,
                name_candidate,
                value,
                unit,
                reference,
                "\n".join(
                    lines[
                        i:
                        consumed_until + 1
                    ]
                ),
                report_id,
                document_name,
                timestamp,
            )

        i = max(
            i + 1,
            consumed_until + 1,
        )

    # ---------------------------------------------------------------
    # C. OCR-collapsed laboratory tables
    # ---------------------------------------------------------------

    _extract_collapsed_lab_rows(
        full_text,
        data,
        report_id,
        document_name,
        timestamp,
    )


# ---------------------------------------------------------------------------
# Medication extraction
# ---------------------------------------------------------------------------

def _extract_medications(
    lines: list[str],
    data: dict[str, Any],
    report_id: str,
    document_name: str,
    timestamp: str,
) -> None:

    blocked = {
        "take",
        "tablet",
        "capsule",
        "prescription",
        "discharge",
        "admission",
        "medication",
        "medicine",
        "continue",
        "current",
        "medical",
        "general",
    }

    for line in lines:

        lower = line.lower()

        # Clinician lines.
        if re.search(
            r"^\s*(?:dr\.?\s+|doctor\s*[:=-]|"
            r"referred\s+by|referring\s+doctor)",
            line,
            re.I,
        ):
            continue

        if (
            re.search(
                r"\b(?:mbbs|md\b|dm\b|ms\b|dnb\b|frcs\b|"
                r"phd\b|mrcp\b|consultant|physician|surgeon)\b",
                line,
                re.I,
            )
            and not re.search(
                r"\b(?:tab|tablet|capsule|cap|rx|"
                r"prescription|take|medication|medicine)\b",
                lower,
            )
        ):
            continue

        dose = _first(
            line,
            r"\b(\d+(?:\.\d+)?\s*"
            r"(?:mg|mcg|µg|ug|g|ml|units?|iu))\b",
        )

        frequency = _first(
            line,
            FREQUENCY,
            0,
        )

        route = _first(
            line,
            r"\b(oral|po|iv|im|topical|inhaled|"
            r"subcutaneous|sc|intramuscular|intravenous)\b",
            1,
        )

        duration = _first(
            line,
            r"\bfor\s+\d+\s+"
            r"(?:days?|weeks?|months?)\b",
            0,
        )

        has_medication_context = bool(
            dose
            or frequency
            or re.search(
                r"\b(?:tab|tablet|cap|capsule|rx|"
                r"prescription|take|medication|medicine)\b",
                lower,
            )
        )

        if not has_medication_context:
            continue

        cleaned = re.sub(
            r"^(?:medication\s*[:=-]?\s*|"
            r"tab(?:let)?\.?\s*|cap(?:sule)?\.?\s*|"
            r"inj(?:ection)?\.?\s*|syrup\.?\s*|"
            r"rx\s*[:.-]?\s*)",
            "",
            line,
            flags=re.I,
        ).strip()

        # Important:
        # "Continue current medication" is not a medication.
        if re.fullmatch(
            r"(?:continue|stop|start|take|use)\s+"
            r"(?:the\s+)?current\s+medication\.?",
            cleaned,
            re.I,
        ):
            continue

        name_match = re.match(
            r"([A-Za-z][A-Za-z0-9+./'-]*"
            r"(?:\s+[A-Za-z][A-Za-z0-9+./'-]*){0,4})",
            cleaned,
        )

        if not name_match:
            continue

        name = name_match.group(1).strip()

        name = re.split(
            r"\s+(?:\d+(?:\.\d+)?\s*"
            r"(?:mg|mcg|µg|ug|g|ml|units?|iu)\b)",
            name,
            flags=re.I,
        )[0].strip()

        if name.lower() in blocked:
            continue

        if re.search(
            r"^(?:dr\.?|doctor)$|"
            r"\b(?:mbbs|md|dnb|phd|consultant|"
            r"physician|surgeon)\b",
            name,
            re.I,
        ):
            continue

        if LAB_KEYWORDS.search(name):
            continue

        status = "unknown"

        if re.search(
            r"\b(?:stop|stopped|discontinued)\b",
            lower,
        ):
            status = "discontinued"

        elif re.search(
            r"\b(?:continue|continued|current|ongoing)\b",
            lower,
        ):
            status = "current"

        _append_unique(
            data["medications"],
            _fact(
                name,
                line,
                report_id,
                document_name,
                timestamp,
                dose=dose,
                frequency=frequency,
                route=route,
                duration=duration,
                status=status,
            ),
            keys=(
                "name",
                "dose",
                "frequency",
            ),
        )


# ---------------------------------------------------------------------------
# Allergy extraction
# ---------------------------------------------------------------------------

def _extract_allergies(
    lines: list[str],
    data: dict[str, Any],
    report_id: str,
    document_name: str,
    timestamp: str,
) -> None:

    for line in lines:

        lower = line.lower()

        if not re.search(
            r"\b(?:allerg(?:y|ies)|allergic|intolerance|"
            r"adverse drug reaction)\b",
            lower,
        ):
            continue

        # Do not convert "ALLERGIES" heading into an allergy.
        if lower.strip(" :-") in {
            "allergies",
            "allergy",
            "allergic",
        }:
            continue

        if re.search(
            r"\b(?:no known|no reported|denies|without)\s+"
            r"(?:drug\s+)?allerg(?:y|ies)\b",
            lower,
        ):

            _append_unique(
                data["allergies"],
                _fact(
                    "No known drug allergies",
                    line,
                    report_id,
                    document_name,
                    timestamp,
                    type="allergy",
                    context="negated",
                ),
                keys=("name",),
            )

            continue

        name = _first(
            line,
            r"(?:allergy|allergic to|intolerance to|"
            r"reaction to)"
            r"\s*[:=-]?\s*"
            r"([A-Za-z][A-Za-z0-9 +./'-]{1,60})",
            1,
        )

        if not name:
            name = line

        reaction = _first(
            line,
            r"\b(rash|hives|anaphylaxis|nausea|vomiting|"
            r"swelling|itching|breathing difficulty|"
            r"shortness of breath)\b",
        )

        severity = _first(
            line,
            r"\b(mild|moderate|severe)\b",
        )

        allergy_type = "allergy"

        if "intolerance" in lower:
            allergy_type = "intolerance"

        elif "adverse" in lower:
            allergy_type = "adverse_drug_reaction"

        _append_unique(
            data["allergies"],
            _fact(
                name,
                line,
                report_id,
                document_name,
                timestamp,
                type=allergy_type,
                reaction=reaction,
                severity=severity,
            ),
            keys=(
                "name",
                "reaction",
            ),
        )


# ---------------------------------------------------------------------------
# Vaccinations
# ---------------------------------------------------------------------------

def _extract_vaccinations(
    lines: list[str],
    data: dict[str, Any],
    report_id: str,
    document_name: str,
    timestamp: str,
) -> None:

    for line in lines:

        if not re.search(
            r"\b(?:vaccine|vaccination|immunization|"
            r"immunisation)\b",
            line,
            re.I,
        ):
            continue

        if line.strip().lower() in {
            "vaccine",
            "vaccination",
            "record",
            "details",
            "status",
        }:
            continue

        name = _first(
            line,
            r"(?:vaccine|vaccination|immunization|"
            r"immunisation)"
            r"\s*[:=-]?\s*"
            r"([A-Za-z0-9 +./'-]{2,60})",
            1,
        )

        if not name:
            continue

        date = _first(
            line,
            DATE,
            0,
        )

        dose_number = _first(
            line,
            r"\bdose\s*(\d+)\b",
        )

        _append_unique(
            data["vaccinations"],
            _fact(
                name,
                line,
                report_id,
                document_name,
                timestamp,
                date=date,
                doseNumber=dose_number,
            ),
            keys=(
                "name",
                "date",
            ),
        )


# ---------------------------------------------------------------------------
# Imaging
# ---------------------------------------------------------------------------

def _extract_imaging(
    lines: list[str],
    data: dict[str, Any],
    report_id: str,
    document_name: str,
    timestamp: str,
) -> None:

    imaging_section = "study"

    modalities = (
        "MRI",
        "CT",
        "X-ray",
        "Ultrasound",
        "ECG",
        "Echo",
        "Mammography",
    )

    for line in lines:

        lower = line.lower().strip()

        if re.match(
            r"^(findings?|impression|conclusion)\s*[:=-]?$",
            lower,
        ):

            if (
                "impression" in lower
                or "conclusion" in lower
            ):
                imaging_section = "impression"
            else:
                imaging_section = "findings"

            continue

        modality_match = re.search(
            r"\b(mri|ct|x-ray|xray|ultrasound|ecg|"
            r"echo|mammography)\b",
            line,
            re.I,
        )

        if modality_match:

            modality = modality_match.group(1)

            normalized_modality = next(
                (
                    item
                    for item in modalities
                    if item.lower()
                    == modality.lower()
                ),
                modality.upper(),
            )

            body_part = _first(
                line,
                r"\b(chest|brain|head|abdomen|pelvis|spine|"
                r"knee|shoulder|breast|heart|neck|sinus)\b",
            )

            date = _first(
                line,
                DATE,
                0,
            )

            _append_unique(
                data["imaging"],
                _fact(
                    normalized_modality,
                    line,
                    report_id,
                    document_name,
                    timestamp,
                    modality=normalized_modality,
                    section=imaging_section,
                    date=date,
                    bodyPart=body_part,
                ),
                keys=(
                    "name",
                    "date",
                    "section",
                ),
            )

        elif (
            imaging_section
            in {
                "findings",
                "impression",
            }
            and len(line) > 8
            and not re.fullmatch(
                r"(?:radiology\s+)?"
                r"(?:findings?|impression|conclusion)",
                line,
                re.I,
            )
        ):

            if any(
                keyword in lower
                for keyword in (
                    "normal",
                    "abnormal",
                    "lesion",
                    "mass",
                    "fracture",
                    "effusion",
                    "opacity",
                    "consolidation",
                    "infiltrate",
                    "no evidence",
                )
            ):

                _append_unique(
                    data["imaging"],
                    _fact(
                        "Radiology "
                        + imaging_section.title(),
                        line,
                        report_id,
                        document_name,
                        timestamp,
                        section=imaging_section,
                        date=_first(
                            line,
                            DATE,
                            0,
                        ),
                    ),
                    keys=(
                        "name",
                        "originalText",
                    ),
                )


# ---------------------------------------------------------------------------
# Symptoms / diagnoses / procedures / encounters
# ---------------------------------------------------------------------------

def _extract_clinical_events(
    lines: list[str],
    data: dict[str, Any],
    report_id: str,
    document_name: str,
    timestamp: str,
) -> None:

    ignored_headings = {
        "present illness",
        "past history",
        "history",
        "assessment",
        "diagnosis",
        "diagnoses",
        "chief complaint",
        "symptoms",
        "procedures",
        "allergies",
        "medications",
        "plan",
        "clinical details",
    }

    for line in lines:

        lower = line.lower().strip()

        date = _first(
            line,
            DATE,
            0,
        )

        if lower in ignored_headings:
            continue

        # -------------------------------------------------------
        # Symptoms
        # -------------------------------------------------------

        if re.search(
            r"\b(?:chief complaint|symptom|pain|fever|cough|"
            r"nausea|fatigue|breathlessness|vomiting|"
            r"dizziness|headache|weakness)\b",
            lower,
        ):

            if lower not in {
                "chief complaint",
                "symptoms",
            }:

                duration = _first(
                    line,
                    r"\bfor\s+\d+\s+"
                    r"(?:days?|weeks?|months?)\b",
                    0,
                )

                severity = _first(
                    line,
                    r"\b(mild|moderate|severe)\b",
                    1,
                )

                _append_unique(
                    data["symptoms"],
                    _fact(
                        line,
                        line,
                        report_id,
                        document_name,
                        timestamp,
                        date=date,
                        duration=duration,
                        severity=severity,
                    ),
                    keys=(
                        "name",
                        "date",
                    ),
                )

        # -------------------------------------------------------
        # Diagnoses
        # -------------------------------------------------------

        diagnosis_match = re.search(
            r"\b(?:diagnosis|diagnoses|assessment|condition)"
            r"\s*[:=-]\s*(.+)$",
            line,
            re.I,
        )

        if diagnosis_match:

            name = diagnosis_match.group(1).strip()

            if name.lower() not in {
                "diagnosis",
                "diagnoses",
                "assessment",
            }:

                _append_unique(
                    data["diagnoses"],
                    _fact(
                        name,
                        line,
                        report_id,
                        document_name,
                        timestamp,
                        status=_context(line),
                        date=date,
                    ),
                    keys=(
                        "name",
                        "date",
                    ),
                )

        # -------------------------------------------------------
        # Historical conditions
        # -------------------------------------------------------

        history_match = re.search(
            r"\bhistory\s+of\s+(.+)$",
            line,
            re.I,
        )

        if history_match:

            name = history_match.group(1).strip()

            if name.lower() not in {
                "present illness",
                "history",
            }:

                _append_unique(
                    data["diagnoses"],
                    _fact(
                        name,
                        line,
                        report_id,
                        document_name,
                        timestamp,
                        status="historical",
                        date=date,
                    ),
                    keys=(
                        "name",
                        "date",
                    ),
                )

        # -------------------------------------------------------
        # Procedures
        # -------------------------------------------------------

        if re.search(
            r"\b(?:procedure|surgery|operation|biopsy|"
            r"endoscopy|angioplasty|dialysis|transfusion)\b",
            lower,
        ):

            if lower not in {
                "procedures",
                "procedure",
            }:

                _append_unique(
                    data["procedures"],
                    _fact(
                        line,
                        line,
                        report_id,
                        document_name,
                        timestamp,
                        date=date,
                    ),
                    keys=(
                        "name",
                        "date",
                    ),
                )

        # -------------------------------------------------------
        # Hospital encounters
        # -------------------------------------------------------

        if re.search(
            r"\b(?:admission|admitted|discharge|"
            r"discharged|hospitalized|hospitalised)\b",
            lower,
        ):

            admission_date = _first(
                line,
                r"\b(?:admission|admitted)\s*(?:date)?\s*"
                r"[:=-]?\s*(" + DATE + r")",
                1,
            )

            discharge_date = _first(
                line,
                r"\b(?:discharge|discharged)\s*(?:date)?\s*"
                r"[:=-]?\s*(" + DATE + r")",
                1,
            )

            facility = _first(
                line,
                r"\b[A-Z][A-Za-z&.' -]{2,80}"
                r"(?:Hospital|Clinic|Medical Centre|Medical Center)\b",
                0,
            )

            _append_unique(
                data["encounters"],
                _fact(
                    "Hospital encounter",
                    line,
                    report_id,
                    document_name,
                    timestamp,
                    admissionDate=admission_date,
                    dischargeDate=discharge_date,
                    facility=facility,
                    date=date,
                ),
                keys=(
                    "name",
                    "date",
                ),
            )


# ---------------------------------------------------------------------------
# Vitals
# ---------------------------------------------------------------------------

def _extract_vitals(
    lines: list[str],
    data: dict[str, Any],
    report_id: str,
    document_name: str,
    timestamp: str,
) -> None:

    for line in lines:

        date = _first(
            line,
            DATE,
            0,
        )

        # Strict BP label.
        bp = re.search(
            r"\b(?:blood\s+pressure|bp)\s*[:=-]?\s*"
            r"(\d{2,3}/\d{2,3})\s*(mmhg)?\b",
            line,
            re.I,
        )

        if bp:

            _append_unique(
                data["vitals"],
                _fact(
                    "Blood pressure",
                    line,
                    report_id,
                    document_name,
                    timestamp,
                    value=bp.group(1),
                    unit="mmHg",
                    date=date,
                ),
                keys=(
                    "name",
                    "value",
                    "date",
                ),
            )

        # Heart rate.
        heart_rate = re.search(
            r"\b(?:heart\s+rate|pulse|hr)\s*[:=-]?\s*"
            r"(\d{2,3})\s*(bpm)?\b",
            line,
            re.I,
        )

        if heart_rate:

            _append_unique(
                data["vitals"],
                _fact(
                    "Heart rate",
                    line,
                    report_id,
                    document_name,
                    timestamp,
                    value=heart_rate.group(1),
                    unit="bpm",
                    date=date,
                ),
                keys=(
                    "name",
                    "value",
                    "date",
                ),
            )

        # Temperature.
        temperature = re.search(
            r"\b(?:temperature|temp)\s*[:=-]?\s*"
            r"(\d{2}(?:\.\d+)?)\s*(°?c|°?f)?\b",
            line,
            re.I,
        )

        if temperature:

            unit = temperature.group(2)

            if unit:
                unit = unit.upper()

            _append_unique(
                data["vitals"],
                _fact(
                    "Temperature",
                    line,
                    report_id,
                    document_name,
                    timestamp,
                    value=temperature.group(1),
                    unit=unit,
                    date=date,
                ),
                keys=(
                    "name",
                    "value",
                    "date",
                ),
            )

        # Oxygen saturation.
        oxygen = re.search(
            r"\b(?:spo2|oxygen\s+saturation)\s*[:=-]?\s*"
            r"(\d{2,3})\s*%?\b",
            line,
            re.I,
        )

        if oxygen:

            _append_unique(
                data["vitals"],
                _fact(
                    "Oxygen saturation",
                    line,
                    report_id,
                    document_name,
                    timestamp,
                    value=oxygen.group(1),
                    unit="%",
                    date=date,
                ),
                keys=(
                    "name",
                    "value",
                    "date",
                ),
            )

        # Respiratory rate.
        respiratory = re.search(
            r"\b(?:respiratory\s+rate|rr)\s*[:=-]?\s*"
            r"(\d{1,3})\s*(?:/min|breaths?/min)?\b",
            line,
            re.I,
        )

        if respiratory:

            _append_unique(
                data["vitals"],
                _fact(
                    "Respiratory rate",
                    line,
                    report_id,
                    document_name,
                    timestamp,
                    value=respiratory.group(1),
                    unit="breaths/min",
                    date=date,
                ),
                keys=(
                    "name",
                    "value",
                    "date",
                ),
            )


# ---------------------------------------------------------------------------
# Main extractor
# ---------------------------------------------------------------------------

def extract_clinical_facts(
    text: str,
    report_id: str,
    document_name: str,
    timestamp: str,
) -> dict[str, Any]:

    normalized_text = _normalize_ocr_text(
        text
    )

    lines = [
        line.strip()
        for line in normalized_text.splitlines()
        if line.strip()
    ]

    document_type = _kind(
        normalized_text,
        document_name,
    )

    data: dict[str, Any] = {
        "schemaVersion": "clinical-facts-v2",

        "document": {
            "documentType": document_type,
        },

        "diagnoses": [],
        "symptoms": [],
        "medications": [],
        "labs": [],
        "imaging": [],
        "allergies": [],
        "vaccinations": [],
        "procedures": [],
        "encounters": [],
        "vitals": [],

        "dataQuality": [],
    }

    # -------------------------------------------------------
    # Metadata
    # -------------------------------------------------------

    metadata = _extract_document_metadata(
    normalized_text,
    lines,
    )

    data["document"].update(
    metadata
    )
    report_dates = metadata.get("reportDates") or []

    if report_dates:
        # Keep the original reportDates list for provenance, but expose
        # one canonical ISO date for timeline/summary consumers.
        data["document"]["reportDate"] = _normalize_date_iso(
            report_dates[0]
        )

    # -------------------------------------------------------
    # Clinical extraction
    # -------------------------------------------------------

    _parse_laboratory_report(
        lines,
        data,
        report_id,
        document_name,
        timestamp,
        normalized_text,
    )

    _extract_medications(
        lines,
        data,
        report_id,
        document_name,
        timestamp,
    )

    _extract_allergies(
        lines,
        data,
        report_id,
        document_name,
        timestamp,
    )

    _extract_vaccinations(
        lines,
        data,
        report_id,
        document_name,
        timestamp,
    )

    _extract_imaging(
        lines,
        data,
        report_id,
        document_name,
        timestamp,
    )

    _extract_clinical_events(
        lines,
        data,
        report_id,
        document_name,
        timestamp,
    )

    _extract_vitals(
        lines,
        data,
        report_id,
        document_name,
        timestamp,
    )

    # -------------------------------------------------------
    # Data quality
    # -------------------------------------------------------

    clinical_categories = (
        "diagnoses",
        "symptoms",
        "medications",
        "labs",
        "imaging",
        "allergies",
        "vaccinations",
        "procedures",
        "encounters",
        "vitals",
    )

    # IMPORTANT:
    # Metadata itself is useful information.
    metadata_categories = (
        "patientNames",
        "patientId",
        "sampleId",
        "doctors",
        "facilities",
        "referringDoctors",
        "reportDates",
    )

    has_clinical_data = any(
        data[key]
        for key in clinical_categories
    )

    has_metadata = any(
        data["document"].get(key)
        for key in metadata_categories
    )

    # Only show the "nothing found" warning if literally
    # nothing meaningful was identified.
    if (
        not has_clinical_data
        and not has_metadata
    ):

        data["dataQuality"].append(
            "No reliably identifiable medical information was found. "
            "View the original report."
        )

    if not data["document"].get(
        "reportDates"
    ):

        data["dataQuality"].append(
            "No report date was identified in the document text."
        )

    if (
        data["document"].get("documentType")
        == "laboratory_report"
        and not data["labs"]
    ):

        data["dataQuality"].append(
            "This appears to be a laboratory report, but the laboratory "
            "table could not be reliably reconstructed from the extracted "
            "text. Review the original report."
        )

    if not data["document"].get(
        "patientNames"
    ):

        data["dataQuality"].append(
            "Patient name was not reliably identified."
        )

    # -------------------------------------------------------
    # Medication safety net
    # -------------------------------------------------------

    suspicious_medications = [
        item.get("name", "")
        for item in data["medications"]
        if re.search(
            r"^dr\.?\s|"
            r"\b(?:mbbs|md|dnb|phd|consultant|"
            r"physician|surgeon)\b",
            str(item.get("name", "")),
            re.I,
        )
    ]

    if suspicious_medications:

        data["dataQuality"].append(
            "Some medication entries may contain clinician or "
            "credential text. Review the original report before "
            "relying on them."
        )

    return data