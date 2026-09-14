"""Internal OCR + medical entity extraction service for LifeRecord.

It receives a report only from the authenticated Next.js backend. It never
returns diagnoses or advice: every result is text found in the supplied file.
"""

import io
import os
import re
from datetime import datetime, timezone
from typing import Any

import fitz
import pytesseract
import spacy
from docx import Document
from fastapi import FastAPI, File, Header, HTTPException, UploadFile
from PIL import Image
from pypdf import PdfReader

app = FastAPI(title="LifeRecord Medical Extraction", version="1.0.0")
SERVICE_TOKEN = os.getenv("MEDICAL_NLP_SERVICE_TOKEN", "")
MEDICAL_MODEL = os.getenv("MEDICAL_NER_MODEL", "d4data/biomedical-ner-all")
ENABLE_TRANSFORMER = os.getenv("ENABLE_MEDICAL_TRANSFORMER", "true").lower() == "true"

_spacy_model: Any | None = None
_medical_ner: Any | None = None


def require_service_token(token: str | None) -> None:
    if not SERVICE_TOKEN or token != SERVICE_TOKEN:
        raise HTTPException(status_code=401, detail="Invalid internal service token")


def get_spacy_model():
    global _spacy_model
    if _spacy_model is None:
        try:
            _spacy_model = spacy.load("en_core_web_sm")
        except OSError:
            _spacy_model = spacy.blank("en")
            _spacy_model.add_pipe("sentencizer")
    return _spacy_model


def get_medical_ner():
    global _medical_ner
    if not ENABLE_TRANSFORMER:
        return None
    if _medical_ner is None:
        try:
            from transformers import pipeline

            _medical_ner = pipeline(
                "token-classification",
                model=MEDICAL_MODEL,
                aggregation_strategy="simple",
            )
        except Exception:
            # Extraction continues using conservative text patterns if the
            # open-source model is unavailable locally.
            _medical_ner = False
    return _medical_ner or None


def ocr_image(image: Image.Image) -> str:
    try:
        return pytesseract.image_to_string(image)
    except pytesseract.TesseractNotFoundError as error:
        raise RuntimeError("Tesseract is not installed or is not on PATH.") from error
    except pytesseract.TesseractError as error:
        raise RuntimeError(f"Tesseract OCR failed: {error}") from error


def extract_pdf(data: bytes) -> tuple[str, bool]:
    direct_text = ""
    try:
        reader = PdfReader(io.BytesIO(data))
        direct_text = "\n".join(page.extract_text() or "" for page in reader.pages).strip()
    except Exception:
        direct_text = ""
    if len(direct_text) >= 80:
        return direct_text, False
    try:
        document = fitz.open(stream=data, filetype="pdf")
        pages = []
        for page in document:
            pixmap = page.get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
            pages.append(ocr_image(Image.open(io.BytesIO(pixmap.tobytes("png")))))
        return "\n".join(pages).strip(), True
    except Exception as error:
        raise RuntimeError(f"Unable to extract text from PDF: {error}") from error


def extract_text(data: bytes, content_type: str, file_name: str) -> tuple[str, bool]:
    lower_name = file_name.lower()
    if content_type == "application/pdf" or lower_name.endswith(".pdf"):
        return extract_pdf(data)
    if content_type.startswith("image/") or lower_name.endswith((".png", ".jpg", ".jpeg")):
        return ocr_image(Image.open(io.BytesIO(data))), True
    if content_type.endswith("wordprocessingml.document") or lower_name.endswith(".docx"):
        document = Document(io.BytesIO(data))
        return "\n".join(paragraph.text for paragraph in document.paragraphs).strip(), False
    raise RuntimeError("This report format is not supported for text extraction.")


def unique(values: list[str]) -> list[str]:
    seen: set[str] = set()
    return [value for value in values if value and not (value.lower() in seen or seen.add(value.lower()))]


def matches(text: str, pattern: str, flags: int = re.IGNORECASE) -> list[str]:
    return unique([match.group(0).strip() for match in re.finditer(pattern, text, flags)])


def structured_entities(text: str) -> dict[str, list[str]]:
    """Conservative entities: all output is an exact substring of report text."""
    entities: dict[str, list[str]] = {
        "diagnoses": [], "conditions": [], "medications": [], "dosages": [],
        "frequencies": [], "allergies": [], "symptoms": [], "labTests": [],
        "labValues": [], "units": [], "vaccinations": [], "procedures": [],
        "dates": [], "hospitals": [], "doctors": [],
    }
    for sentence in re.split(r"[\n.;]+", text):
        clean = sentence.strip()
        if re.search(r"\b(diagnosis|diagnoses|impression|assessment)\b", clean, re.I):
            entities["diagnoses"].append(clean)
        if re.search(r"\b(allergy|allergic)\b", clean, re.I):
            entities["allergies"].append(clean)
        if re.search(r"\b(symptom|complaint|pain|fever|cough|nausea|fatigue)\b", clean, re.I):
            entities["symptoms"].append(clean)
        if re.search(r"\b(vaccine|vaccination|immunization)\b", clean, re.I):
            entities["vaccinations"].append(clean)
        if re.search(r"\b(procedure|surgery|scan|mri|ct|x-ray|ultrasound)\b", clean, re.I):
            entities["procedures"].append(clean)
    entities["dosages"] = matches(text, r"\b\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|units?|iu)\b")
    entities["frequencies"] = matches(text, r"\b(?:once|twice|three times|\d+ times)\s+(?:daily|a day)|\b(?:od|bd|tds|qid|prn)\b")
    entities["labValues"] = matches(text, r"\b[A-Za-z][A-Za-z0-9 /()-]{1,30}\s*[:=]\s*[-+]?\d+(?:\.\d+)?")
    entities["units"] = matches(text, r"\b(?:mg/dl|g/dl|mmol/l|µmol/l|u/l|iu/l|cells/mm3|%)\b")
    entities["dates"] = matches(text, r"\b(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}[/-]\d{1,2}[/-]\d{1,2}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2},?\s+\d{4})\b")
    entities["doctors"] = matches(text, r"\bDr\.?\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\b")
    entities["hospitals"] = matches(text, r"\b[A-Z][A-Za-z&' -]{2,}(?:Hospital|Clinic|Medical Centre|Medical Center|Laboratory|Diagnostics)\b")
    entities["medications"] = matches(text, r"\b[A-Z][a-z]{2,}(?:\s+\d+(?:\.\d+)?\s*(?:mg|mcg|ml))?\b")
    return {key: unique(value) for key, value in entities.items()}


def enrich_with_models(text: str, entities: dict[str, list[str]]) -> tuple[dict[str, list[str]], str]:
    nlp = get_spacy_model()
    for entity in nlp(text).ents:
        if entity.label_ == "DATE":
            entities["dates"].append(entity.text)
        elif entity.label_ in {"ORG", "PERSON"}:
            entities["hospitals" if entity.label_ == "ORG" else "doctors"].append(entity.text)
    model = get_medical_ner()
    if model:
        for entity in model(text[:20000]):
            label = str(entity.get("entity_group", "")).lower()
            value = str(entity.get("word", "")).strip()
            if "disease" in label or "condition" in label:
                entities["conditions"].append(value)
            elif "drug" in label or "medication" in label or "chemical" in label:
                entities["medications"].append(value)
            elif "symptom" in label:
                entities["symptoms"].append(value)
            elif "procedure" in label:
                entities["procedures"].append(value)
    return {key: unique(value) for key, value in entities.items()}, f"spaCy + {MEDICAL_MODEL if model else 'pattern extraction'}"


@app.get("/health")
def health():
    return {"status": "ok", "model": MEDICAL_MODEL, "transformerEnabled": ENABLE_TRANSFORMER}


@app.post("/process")
async def process_report(
    file: UploadFile = File(...),
    x_internal_token: str | None = Header(default=None),
):
    require_service_token(x_internal_token)
    try:
        data = await file.read()
        text, used_ocr = extract_text(data, file.content_type or "", file.filename or "report")
        if not text.strip():
            raise RuntimeError("No readable text was found in this report.")
        entities, model_version = enrich_with_models(text, structured_entities(text))
        now = datetime.now(timezone.utc).isoformat()
        return {
            "ocrStatus": "completed",
            "extractionStatus": "completed",
            "extractedText": text[:100000],
            "extractedEntities": entities,
            "processedAt": now,
            "modelVersion": model_version,
            "usedOcr": used_ocr,
        }
    except Exception as error:
        return {
            "ocrStatus": "failed",
            "extractionStatus": "failed",
            "processingError": str(error),
            "processedAt": datetime.now(timezone.utc).isoformat(),
        }
