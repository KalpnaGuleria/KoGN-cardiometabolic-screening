import os
import re
import tempfile
import shutil
import subprocess
from pathlib import Path
from typing import Dict, Any, List
from backend.services import report_extractor

OCR_SCRIPT = Path(__file__).with_name("ocr.swift")

def read_image_text(image_path: str) -> str:
    if shutil.which("tesseract"):
        command = ["tesseract", image_path, "stdout"]
        environment = None
    elif shutil.which("swift"):
        command = ["swift", str(OCR_SCRIPT), image_path]
        environment = os.environ.copy()
        environment["SWIFT_MODULECACHE_PATH"] = "/private/tmp/kogn-swiftcache"
        environment["CLANG_MODULE_CACHE_PATH"] = "/private/tmp/kogn-clangcache"
    else:
        raise RuntimeError("Image text recognition is unavailable on this system.")

    result = subprocess.run(command, capture_output=True, text=True, timeout=90, env=environment)
    if result.returncode:
        raise RuntimeError(result.stderr.strip() or "Image text recognition failed.")
    return result.stdout

def process_lab_report(file_bytes: bytes, filename: str) -> Dict[str, Any]:
    """
    Integrates report_extractor.py model to extract the 6 CVD model inputs
    strictly from the uploaded patient report file.
    """
    ext = filename.rsplit('.', 1)[-1].lower()
    if ext not in {"pdf", "png", "jpg", "jpeg"}:
        raise ValueError("Upload a PDF, PNG, or JPEG report.")

    # Write uploaded report bytes to a temporary file for report_extractor.py
    suffix = f".{ext}"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp_file:
        tmp_file.write(file_bytes)
        tmp_path = tmp_file.name

    try:
        raw_text = report_extractor.read_pdf_text(tmp_path) if ext == "pdf" else read_image_text(tmp_path)
        details = report_extractor.deterministic_extract(raw_text)
        missing = [f for f in report_extractor.TARGET_FIELDS if f not in details]
        extraction_result = {
            'extracted_fields': {f: d['value'] for f, d in details.items()},
            'field_details': details,
            'missing_fields': missing,
        }
    finally:
        # Clean up temporary file
        if os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except Exception:
                pass

    extracted_values = extraction_result.get('extracted_fields', {})
    field_details = extraction_result.get('field_details', {})
    missing_fields = extraction_result.get('missing_fields', [])

    # Field provenance map for UI
    provenance = {}
    confidence = {}
    for f in report_extractor.TARGET_FIELDS:
        if f in extracted_values:
            provenance[f] = 'extracted'
            det = field_details.get(f, {})
            confidence[f] = 0.95 if det.get('confidence') == 'high' else 0.85
        else:
            provenance[f] = 'missing'

    # Extract additional laboratory panel parameters (e.g. Fasting Glucose, HbA1c, Lipids)
    labs = extract_lab_observations(raw_text)

    return {
        "status": "SUCCESS",
        "filename": filename,
        "extracted_values": extracted_values,
        "field_details": field_details,
        "extracted_labs": labs,
        "confidence": confidence,
        "missing_fields": missing_fields,
        "field_provenance": provenance,
        "raw_text_snippet": raw_text[:500] if raw_text else ""
    }


def extract_lab_observations(text: str) -> Dict[str, Any]:
    """Extract secondary lab observations (Fasting Glucose, HbA1c, Lipids, etc.)"""
    labs = {}
    lab_patterns = {
        'Fasting_Glucose': r'\b(?:fasting glucose|fbs|fasting blood sugar)[\s:]+(\d{2,3}(?:\.\d+)?)',
        'HbA1c': r'\b(?:hba1c|glycated hemoglobin)[\s:]+(\d{1,2}(?:\.\d+)?)',
        'Total_Cholesterol': r'\b(?:total cholesterol|cholesterol)[\s:]+(\d{2,3}(?:\.\d+)?)',
        'LDL': r'\b(?:ldl|ldl-c)[\s:]+(\d{2,3}(?:\.\d+)?)',
        'HDL': r'\b(?:hdl|hdl-c)[\s:]+(\d{2,3}(?:\.\d+)?)',
        'Triglycerides': r'\b(?:triglycerides|tg)[\s:]+(\d{2,3}(?:\.\d+)?)',
        'hs_CRP': r'\b(?:hs-crp|hscrp|crp)[\s:]+(\d{1,2}(?:\.\d+)?)'
    }

    for lab_name, pattern in lab_patterns.items():
        m = re.search(pattern, text, re.IGNORECASE)
        if m:
            try:
                labs[lab_name] = float(m.group(1))
            except ValueError:
                pass

    return labs
