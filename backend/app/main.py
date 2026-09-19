"""Internal OCR + medical entity extraction service for LifeRecord.

It receives a report only from the authenticated Next.js backend.
It never returns diagnoses or advice: every result is text found in the
supplied file.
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
from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from PIL import Image, ImageEnhance, ImageFilter, ImageOps
from pypdf import PdfReader

from .clinical_extraction import extract_clinical_facts


app = FastAPI(
    title="LifeRecord Medical Extraction",
    version="1.0.0",
)


# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------

SERVICE_TOKEN = os.getenv("MEDICAL_NLP_SERVICE_TOKEN", "")

MEDICAL_MODEL = os.getenv(
    "MEDICAL_NER_MODEL",
    "d4data/biomedical-ner-all",
)

ENABLE_TRANSFORMER = (
    os.getenv("ENABLE_MEDICAL_TRANSFORMER", "true").lower() == "true"
)

# Allow an explicit Tesseract path through environment variables.
# This is useful on Windows where Tesseract may not be on PATH.
import shutil

TESSERACT_CMD = os.getenv("TESSERACT_CMD")

if not TESSERACT_CMD:
    if shutil.which("tesseract"):
        TESSERACT_CMD = shutil.which("tesseract")
    elif os.path.exists(r"C:\Program Files\Tesseract-OCR\tesseract.exe"):
        TESSERACT_CMD = r"C:\Program Files\Tesseract-OCR\tesseract.exe"

if TESSERACT_CMD:
    pytesseract.pytesseract.tesseract_cmd = TESSERACT_CMD




_spacy_model: Any | None = None
_medical_ner: Any | None = None


# ---------------------------------------------------------------------------
# Authentication
# ---------------------------------------------------------------------------

def require_service_token(token: str | None) -> None:
    if not SERVICE_TOKEN or token != SERVICE_TOKEN:
        raise HTTPException(
            status_code=401,
            detail="Invalid internal service token",
        )


# ---------------------------------------------------------------------------
# spaCy
# ---------------------------------------------------------------------------

def get_spacy_model():
    global _spacy_model

    if _spacy_model is None:
        try:
            _spacy_model = spacy.load("en_core_web_sm")
        except OSError:
            _spacy_model = spacy.blank("en")
            _spacy_model.add_pipe("sentencizer")

    return _spacy_model


# ---------------------------------------------------------------------------
# Biomedical NER
# ---------------------------------------------------------------------------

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
            # Extraction continues using deterministic/source-grounded
            # extraction if the transformer cannot be loaded.
            _medical_ner = False

    return _medical_ner or None


# ---------------------------------------------------------------------------
# OCR helpers
# ---------------------------------------------------------------------------

def configure_tesseract() -> None:
    """Configure Tesseract when an explicit executable path is provided."""

    if TESSERACT_CMD and os.path.exists(TESSERACT_CMD):
        pytesseract.pytesseract.tesseract_cmd = TESSERACT_CMD

    try:
        version = pytesseract.get_tesseract_version()

        print(f"[OCR] Tesseract version: {version}")
        print(
            f"[OCR] Tesseract executable: "
            f"{pytesseract.pytesseract.tesseract_cmd}"
        )

    except Exception as error:
        print(
            f"[OCR] Tesseract configuration check failed: {error}"
        )


def preprocess_image(image: Image.Image) -> Image.Image:
    """Prepare a scanned document image for OCR."""

    # Convert to RGB first.
    image = image.convert("RGB")

    # Grayscale improves OCR for many scanned documents.
    image = ImageOps.grayscale(image)

    # Improve contrast.
    image = ImageEnhance.Contrast(image).enhance(1.8)

    # Slight sharpening helps text edges.
    image = image.filter(ImageFilter.SHARPEN)

    return image


def clean_ocr_text(text: str) -> str:
    """Clean OCR output without rewriting its medical content."""

    if not text:
        return ""

    # Normalize line endings.
    text = text.replace("\r\n", "\n").replace("\r", "\n")

    # Remove NUL characters.
    text = text.replace("\x00", "")

    # Collapse excessive spaces while preserving line structure.
    text = re.sub(r"[ \t]+", " ", text)

    # Remove excessive blank lines.
    text = re.sub(r"\n{3,}", "\n\n", text)

    return text.strip()


def ocr_image(
    image: Image.Image,
    *,
    page_number: int | None = None,
) -> str:
    """Run Tesseract OCR on one image."""

    configure_tesseract()

    image = preprocess_image(image)

    page_label = (
        f" page {page_number}"
        if page_number is not None
        else ""
    )

    print(
        f"[OCR] Processing{page_label}: "
        f"{image.width}x{image.height}"
    )

    # PSM 6 works well for documents with blocks of text.
    try:
        text = pytesseract.image_to_string(
            image,
            lang="eng",
            config="--oem 3 --psm 3",
        )
    except pytesseract.TesseractNotFoundError as error:
        raise RuntimeError(
            "Tesseract is not installed or could not be found. "
            f"Expected executable: {TESSERACT_CMD}"
        ) from error

    except pytesseract.TesseractError as error:
        raise RuntimeError(
            f"Tesseract OCR failed: {error}"
        ) from error

    text = clean_ocr_text(text)

    print(
        f"[OCR] Extracted{page_label}: "
        f"{len(text)} characters"
    )

    if text:
        print(
            f"[OCR] Preview{page_label}: "
            f"{text[:300].replace(chr(10), ' | ')}"
        )

    return text


def ocr_pdf_page(page: fitz.Page, page_number: int) -> str:
    """Render one PDF page at high resolution and OCR it."""

    # 300 DPI equivalent.
    zoom = 300 / 72
    matrix = fitz.Matrix(zoom, zoom)

    pixmap = page.get_pixmap(
        matrix=matrix,
        alpha=False,
    )

    image_bytes = pixmap.tobytes("png")

    image = Image.open(
        io.BytesIO(image_bytes)
    )

    return ocr_image(
        image,
        page_number=page_number,
    )


def looks_like_useful_text(text: str) -> bool:
    """Determine whether OCR produced enough text to continue."""

    if not text:
        return False

    cleaned = text.strip()

    # Very short output is almost certainly not useful medical text.
    if len(cleaned) < 20:
        return False

    # Count alphanumeric characters.
    alphanumeric_count = sum(
        char.isalnum()
        for char in cleaned
    )

    if alphanumeric_count < 15:
        return False

    return True


# ---------------------------------------------------------------------------
# PDF extraction
# ---------------------------------------------------------------------------

def extract_pdf(data: bytes) -> tuple[str, bool]:
    """
    Extract text from a PDF.

    First attempts normal PDF text extraction.
    If insufficient text is found, renders every page and performs OCR.
    """

    direct_text = ""

    # ---------------------------------------------------------------
    # 1. Try normal PDF text extraction
    # ---------------------------------------------------------------

    try:
        reader = PdfReader(
            io.BytesIO(data)
        )

        direct_pages = []

        for page in reader.pages:
            page_text = page.extract_text() or ""

            if page_text.strip():
                direct_pages.append(page_text)

        direct_text = "\n".join(direct_pages).strip()

        print(
            f"[PDF] Direct text extraction: "
            f"{len(direct_text)} characters"
        )

    except Exception as error:
        print(
            f"[PDF] Direct text extraction failed: {error}"
        )

        direct_text = ""

    # If the PDF already contains meaningful text, don't OCR it.
    if len(direct_text) >= 80:
        print("[PDF] Using native PDF text.")
        return clean_ocr_text(direct_text), False

    # ---------------------------------------------------------------
    # 2. OCR fallback
    # ---------------------------------------------------------------

    print(
        "[PDF] Native text insufficient. "
        "Starting OCR fallback."
    )

    try:
        document = fitz.open(
            stream=data,
            filetype="pdf",
        )

        if document.page_count == 0:
            raise RuntimeError(
                "The PDF contains no pages."
            )

        print(
            f"[OCR] PDF contains "
            f"{document.page_count} page(s)."
        )

        pages: list[str] = []

        for index, page in enumerate(document):
            page_number = index + 1

            try:
                page_text = ocr_pdf_page(
                    page,
                    page_number,
                )

                if page_text:
                    pages.append(page_text)

            except Exception as error:
                print(
                    f"[OCR] Page {page_number} failed: "
                    f"{error}"
                )

                # Continue processing other pages rather than losing
                # the entire document.
                continue

        document.close()

        ocr_text = clean_ocr_text(
            "\n\n".join(pages)
        )

        print(
            f"[OCR] Total OCR output: "
            f"{len(ocr_text)} characters"
        )

        if not looks_like_useful_text(ocr_text):
            raise RuntimeError(
                "OCR completed but produced no usable text. "
                "The scanned PDF may have very low resolution, "
                "poor contrast, unsupported handwriting, or "
                "an image format that Tesseract cannot recognize."
            )

        return ocr_text, True

    except RuntimeError:
        raise

    except Exception as error:
        raise RuntimeError(
            f"Unable to OCR PDF: {error}"
        ) from error


# ---------------------------------------------------------------------------
# Generic document extraction
# ---------------------------------------------------------------------------

def extract_text(
    data: bytes,
    content_type: str,
    file_name: str,
) -> tuple[str, bool]:

    lower_name = file_name.lower()

    if (
        content_type == "application/pdf"
        or lower_name.endswith(".pdf")
    ):
        return extract_pdf(data)

    if (
        content_type.startswith("image/")
        or lower_name.endswith(
            (".png", ".jpg", ".jpeg")
        )
    ):
        image = Image.open(
            io.BytesIO(data)
        )

        text = ocr_image(image)

        if not looks_like_useful_text(text):
            raise RuntimeError(
                "OCR completed but produced no usable text "
                "from the image."
            )

        return text, True

    if (
        content_type.endswith(
            "wordprocessingml.document"
        )
        or lower_name.endswith(".docx")
    ):
        document = Document(
            io.BytesIO(data)
        )

        text = "\n".join(
            paragraph.text
            for paragraph in document.paragraphs
        ).strip()

        if not text:
            raise RuntimeError(
                "No readable text was found in this Word document."
            )

        return text, False

    raise RuntimeError(
        "This report format is not supported for text extraction."
    )


# ---------------------------------------------------------------------------
# Legacy/general entity extraction helpers
# ---------------------------------------------------------------------------

def unique(values: list[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []

    for value in values:
        if not value:
            continue

        key = value.lower()

        if key in seen:
            continue

        seen.add(key)
        result.append(value)

    return result


def matches(
    text: str,
    pattern: str,
    flags: int = re.IGNORECASE,
) -> list[str]:

    return unique(
        [
            match.group(0).strip()
            for match in re.finditer(
                pattern,
                text,
                flags,
            )
        ]
    )


def structured_entities(
    text: str,
) -> dict[str, list[str]]:

    entities: dict[str, list[str]] = {
        "diagnoses": [],
        "conditions": [],
        "medications": [],
        "dosages": [],
        "frequencies": [],
        "allergies": [],
        "symptoms": [],
        "labTests": [],
        "labValues": [],
        "units": [],
        "vaccinations": [],
        "procedures": [],
        "dates": [],
        "hospitals": [],
        "doctors": [],
    }

    for sentence in re.split(
        r"[\n.;]+",
        text,
    ):
        clean = sentence.strip()

        if re.search(
            r"\b(diagnosis|diagnoses|impression|assessment)\b",
            clean,
            re.I,
        ):
            entities["diagnoses"].append(clean)

        if re.search(
            r"\b(allergy|allergic)\b",
            clean,
            re.I,
        ):
            entities["allergies"].append(clean)

        if re.search(
            r"\b(symptom|complaint|pain|fever|cough|nausea|fatigue)\b",
            clean,
            re.I,
        ):
            entities["symptoms"].append(clean)

        if re.search(
            r"\b(vaccine|vaccination|immunization)\b",
            clean,
            re.I,
        ):
            entities["vaccinations"].append(clean)

        if re.search(
            r"\b(procedure|surgery|scan|mri|ct|x-ray|ultrasound)\b",
            clean,
            re.I,
        ):
            entities["procedures"].append(clean)

    entities["dosages"] = matches(
        text,
        r"\b\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|units?|iu)\b",
    )

    entities["frequencies"] = matches(
        text,
        r"\b(?:once|twice|three times|\d+ times)\s+"
        r"(?:daily|a day)|\b(?:od|bd|tds|qid|prn)\b",
    )

    entities["labValues"] = matches(
        text,
        r"\b[A-Za-z][A-Za-z0-9 /()-]{1,30}"
        r"\s*[:=]\s*[-+]?\d+(?:\.\d+)?",
    )

    entities["units"] = matches(
        text,
        r"\b(?:mg/dl|g/dl|mmol/l|µmol/l|u/l|iu/l|cells/mm3|%)\b",
    )

    entities["dates"] = matches(
        text,
        r"\b(?:"
        r"\d{1,2}[/-]\d{1,2}[/-]\d{2,4}"
        r"|"
        r"\d{4}[/-]\d{1,2}[/-]\d{1,2}"
        r"|"
        r"(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)"
        r"[a-z]*\s+\d{1,2},?\s+\d{4}"
        r")\b",
    )

    entities["doctors"] = matches(
        text,
        r"\bDr\.?\s+[A-Z][a-z]+"
        r"(?:\s+[A-Z][a-z]+){0,2}\b",
    )

    entities["hospitals"] = matches(
        text,
        r"\b[A-Z][A-Za-z&' -]{2,}"
        r"(?:Hospital|Clinic|Medical Centre|Medical Center|"
        r"Laboratory|Diagnostics)\b",
    )

    entities["medications"] = matches(
        text,
        r"\b[A-Z][a-z]{2,}"
        r"(?:\s+\d+(?:\.\d+)?\s*(?:mg|mcg|ml))?\b",
    )

    return {
        key: unique(value)
        for key, value in entities.items()
    }


# ---------------------------------------------------------------------------
# Optional model enrichment
# ---------------------------------------------------------------------------

def enrich_with_models(
    text: str,
    entities: dict[str, list[str]],
) -> tuple[dict[str, list[str]], str]:

    nlp = get_spacy_model()

    for entity in nlp(text).ents:

        if entity.label_ == "DATE":
            entities["dates"].append(entity.text)

        elif entity.label_ in {"ORG", "PERSON"}:

            if entity.label_ == "ORG":
                entities["hospitals"].append(entity.text)

            else:
                entities["doctors"].append(entity.text)

    model = get_medical_ner()

    if model:
        for entity in model(text[:20000]):

            label = str(
                entity.get(
                    "entity_group",
                    "",
                )
            ).lower()

            value = str(
                entity.get(
                    "word",
                    "",
                )
            ).strip()

            if (
                "disease" in label
                or "condition" in label
            ):
                entities["conditions"].append(value)

            elif (
                "drug" in label
                or "medication" in label
                or "chemical" in label
            ):
                entities["medications"].append(value)

            elif "symptom" in label:
                entities["symptoms"].append(value)

            elif "procedure" in label:
                entities["procedures"].append(value)

    return (
        {
            key: unique(value)
            for key, value in entities.items()
        },
        (
            f"spaCy + {MEDICAL_MODEL}"
            if model
            else "pattern extraction"
        ),
    )


# ---------------------------------------------------------------------------
# Health endpoint
# ---------------------------------------------------------------------------

@app.get("/health")
def health():

    configure_tesseract()

    return {
        "status": "ok",
        "model": MEDICAL_MODEL,
        "transformerEnabled": ENABLE_TRANSFORMER,
        "tesseract": (
            str(pytesseract.get_tesseract_version())
            if TESSERACT_CMD and os.path.exists(TESSERACT_CMD)
            else "not-found"
),
    }


# ---------------------------------------------------------------------------
# Processing endpoint
# ---------------------------------------------------------------------------

@app.post("/process")
async def process_report(
    file: UploadFile = File(...),
    report_id: str = Form(default=""),
    report_name: str = Form(default=""),
    x_internal_token: str | None = Header(default=None),
):

    require_service_token(x_internal_token)

    try:

        data = await file.read()

        if not data:
            raise RuntimeError(
                "The uploaded report is empty."
            )

        print(
            "\n================================================"
        )
        print(
            f"[PROCESS] Report: "
            f"{report_name or file.filename}"
        )
        print(
            f"[PROCESS] Content type: "
            f"{file.content_type}"
        )
        print(
            f"[PROCESS] File size: "
            f"{len(data):,} bytes"
        )
        print(
            "================================================"
        )

        # -----------------------------------------------------------
        # Extract text / OCR
        # -----------------------------------------------------------

        text, used_ocr = extract_text(
            data,
            file.content_type or "",
            file.filename or "report",
        )

        text = clean_ocr_text(text)

        if not text:
            raise RuntimeError(
                "No readable text was found in this report."
            )

        if not looks_like_useful_text(text):
            raise RuntimeError(
                "Text extraction completed, but the resulting "
                "text was too short or unusable."
            )

        print(
            f"[PROCESS] Final text length: "
            f"{len(text)} characters"
        )

        print(
            "[PROCESS] OCR used: "
            f"{used_ocr}"
        )

        print(
            "[PROCESS] Text preview: "
            f"{text[:500].replace(chr(10), ' | ')}"
        )

        # -----------------------------------------------------------
        # Clinical extraction
        # -----------------------------------------------------------

        now = datetime.now(
            timezone.utc
        ).isoformat()

        entities = extract_clinical_facts(
            text,
            report_id,
            report_name or file.filename or "report",
            now,
        )

        # Do not call the transformer just to build the version string
        # if the deterministic extractor is the source of truth.
        model_version = (
            "clinical-facts-v2; "
            f"spaCy + {MEDICAL_MODEL if ENABLE_TRANSFORMER else 'pattern context'}"
        )

        print(
            "[PROCESS] Clinical extraction completed."
        )

        print(
            "================================================\n"
        )

        return {
            "ocrStatus": "completed",
            "extractionStatus": "completed",
            "extractedText": text[:100000],
            "extractedEntities": entities,
            "processedAt": now,
            "modelVersion": model_version,
            "usedOcr": used_ocr,
        }

    except HTTPException:
        raise

    except Exception as error:

        print(
            "\n================================================"
        )
        print(
            "[PROCESS ERROR]"
        )
        print(
            repr(error)
        )
        print(
            "================================================\n"
        )

        return {
            "ocrStatus": "failed",
            "extractionStatus": "failed",
            "processingError": str(error),
            "processedAt": datetime.now(
                timezone.utc
            ).isoformat(),
        }