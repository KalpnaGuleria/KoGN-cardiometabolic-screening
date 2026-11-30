"""
report_extractor.py — hybrid extractor for the 6 CVD model inputs from text-based PDFs.

Strategy: local, deterministic extraction of labelled clinical values. Missing values
are left for manual review; the application does not send report text to an external service.

Targets: Age, Sex, BMI, Waist_Circumference, Systolic_BP, Diastolic_BP.
Age/Sex come off the header; BP is parsed from "120/80"; BMI falls back to height+weight.
Anything genuinely absent is returned in missing_fields (-> manual entry in the portal).

Dependency: pdfplumber for text-based PDFs.
"""
import re
from datetime import date, datetime

import pdfplumber

TARGET_FIELDS = ['Age', 'Sex', 'BMI', 'Waist_Circumference', 'Systolic_BP', 'Diastolic_BP']

# plausibility bounds — same spirit as the training clip_bounds; out-of-range -> flagged for review
BOUNDS = {
    'Age': (18.0, 90.0), 'BMI': (13.0, 60.0),
    'Waist_Circumference': (50.0, 160.0),
    'Systolic_BP': (70.0, 250.0), 'Diastolic_BP': (40.0, 130.0),
}

# single-value labelled fields (first capture group = value)
PATTERNS = {
    'Age': [r'\bage\b\s*[:\-]?\s*(\d{1,3})\s*(?:years?|yrs?|y)?\b'],
    'Sex': [r'\b(?:sex|gender)\b\s*[:\-]?\s*(male|female|m|f)\b'],
    'BMI': [r'\b(?:bmi|body\s*mass\s*index)\b\s*[:\-]?\s*(\d{1,2}(?:\.\d+)?)'],
    'Waist_Circumference': [r'\b(?:waist(?:\s*circumference)?|wc)\b\s*[:\-]?\s*(\d{2,3}(?:\.\d+)?)\s*(?:cm)?'],
}
BP_PATTERN     = r'\b(?:blood\s*pressure|b\.?\s?p\.?)\b\s*[:\-]?\s*(\d{2,3})\s*/\s*(\d{2,3})'
SYSTOLIC_PATTERN = r'\b(?:systolic(?:\s*(?:blood\s*)?pressure|\s*bp)?|sbp)\b\s*[:\-]?\s*(\d{2,3})(?:\s*mmhg)?\b'
DIASTOLIC_PATTERN = r'\b(?:diastolic(?:\s*(?:blood\s*)?pressure|\s*bp)?|dbp)\b\s*[:\-]?\s*(\d{2,3})(?:\s*mmhg)?\b'
HEIGHT_PATTERN = r'\b(?:height|ht)\b\s*[:\-]?\s*(\d{2,3}(?:\.\d+)?)\s*(cm|m|meter|metre)?\b'
WEIGHT_PATTERN = r'\b(?:weight|wt)\b\s*[:\-]?\s*(\d{2,3}(?:\.\d+)?)\s*(?:kgs?)?\b'
DOB_PATTERN    = r'\b(?:d\.?o\.?b\.?|date\s*of\s*birth)\b\s*[:\-]?\s*(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})'


# ---------- io ----------

def read_pdf_text(pdf_path):
    """Return the full text layer of a text-based PDF (lower-cased for matching, plus raw for LLM)."""
    pages = []
    with pdfplumber.open(pdf_path) as pdf:
        for pg in pdf.pages:
            pages.append(pg.extract_text() or '')
    raw = '\n'.join(pages)
    return raw


# ---------- helpers ----------

def _first(patterns, text):
    for pat in patterns:
        m = re.search(pat, text, flags=re.IGNORECASE)
        if m:
            return m
    return None

def _snippet(text, span, pad=25):
    lo = max(0, span[0] - pad); hi = min(len(text), span[1] + pad)
    return text[lo:hi].replace('\n', ' ').strip()

def _in_bounds(field, value):
    if field not in BOUNDS:
        return True
    lo, hi = BOUNDS[field]
    return lo <= value <= hi

def _norm_sex(raw):
    return {'m': 'Male', 'male': 'Male', 'f': 'Female', 'female': 'Female'}.get(raw.lower().strip())

def _bmi_from_hw(text):
    """Fallback BMI from height + weight if BMI itself isn't printed."""
    h = _first([HEIGHT_PATTERN], text); w = _first([WEIGHT_PATTERN], text)
    if not (h and w):
        return None
    hv = float(h.group(1)); unit = (h.group(2) or 'cm').lower()
    h_m = hv if hv < 3 or unit.startswith('m') and unit != 'cm' else hv / 100.0
    wv = float(w.group(1))
    if h_m <= 0:
        return None
    bmi = round(wv / (h_m ** 2), 1)
    return bmi, _snippet(text, (min(h.start(), w.start()), max(h.end(), w.end())))

def _age_from_dob(text):
    m = _first([DOB_PATTERN], text)
    if not m:
        return None
    for fmt in ('%d/%m/%Y', '%d-%m-%Y', '%d/%m/%y', '%d-%m-%y'):
        try:
            dob = datetime.strptime(m.group(1), fmt).date()
            today = date.today()
            age = today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
            return age, _snippet(text, m.span())
        except ValueError:
            continue
    return None


# ---------- deterministic pass ----------

def deterministic_extract(text):
    out = {}

    # labelled single-value fields
    for field, pats in PATTERNS.items():
        m = _first(pats, text)
        if not m:
            continue
        if field == 'Sex':
            val = _norm_sex(m.group(1))
            if val:
                out['Sex'] = {'value': val, 'confidence': 'high', 'method': 'regex', 'source': _snippet(text, m.span())}
            continue
        val = float(m.group(1))
        if _in_bounds(field, val):
            out[field] = {'value': val, 'confidence': 'high', 'method': 'regex', 'source': _snippet(text, m.span())}

    # blood pressure pair
    m = _first([BP_PATTERN], text)
    if m:
        sbp, dbp = float(m.group(1)), float(m.group(2))
        if _in_bounds('Systolic_BP', sbp):
            out['Systolic_BP'] = {'value': sbp, 'confidence': 'high', 'method': 'regex', 'source': _snippet(text, m.span())}
        if _in_bounds('Diastolic_BP', dbp):
            out['Diastolic_BP'] = {'value': dbp, 'confidence': 'high', 'method': 'regex', 'source': _snippet(text, m.span())}

    for field, pattern in [('Systolic_BP', SYSTOLIC_PATTERN), ('Diastolic_BP', DIASTOLIC_PATTERN)]:
        if field in out:
            continue
        labelled = _first([pattern], text)
        if labelled:
            value = float(labelled.group(1))
            if _in_bounds(field, value):
                out[field] = {'value': value, 'confidence': 'high', 'method': 'regex', 'source': _snippet(text, labelled.span())}

    # BMI fallback from height/weight
    if 'BMI' not in out:
        hw = _bmi_from_hw(text)
        if hw and _in_bounds('BMI', hw[0]):
            out['BMI'] = {'value': hw[0], 'confidence': 'medium', 'method': 'computed_height_weight', 'source': hw[1]}

    # Age fallback from DOB
    if 'Age' not in out:
        ad = _age_from_dob(text)
        if ad and _in_bounds('Age', ad[0]):
            out['Age'] = {'value': ad[0], 'confidence': 'medium', 'method': 'computed_dob', 'source': ad[1]}

    return out
