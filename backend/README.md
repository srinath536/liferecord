# Medical OCR service

This internal FastAPI service receives already-authorized report bytes from the Next.js app. It has no public B2 URLs or patient session endpoints.

1. Create a virtual environment and install `pip install -r requirements.txt`.
2. Install the Tesseract binary and ensure `tesseract` is on `PATH`.
3. Download the spaCy model: `python -m spacy download en_core_web_sm`.
4. Set `MEDICAL_NLP_SERVICE_TOKEN` to the same secret used by the Next.js app.
5. Run `uvicorn app.main:app --host 127.0.0.1 --port 8001` from this folder.

The first processing request downloads the open-source Hugging Face model configured by `MEDICAL_NER_MODEL` (default `d4data/biomedical-ner-all`). Set `ENABLE_MEDICAL_TRANSFORMER=false` to run only spaCy and conservative text extraction.

Run `python -m unittest tests/test_extraction.py` for the included sample-report extraction test. It verifies that returned values are present in the sample text; it does not make clinical claims.
