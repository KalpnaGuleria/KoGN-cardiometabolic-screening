import json
from typing import Dict, List, Any
from backend.config.app_config import CLINICAL_CONFIG_PATH

def load_clinical_config() -> dict:
    if CLINICAL_CONFIG_PATH.exists():
        with open(CLINICAL_CONFIG_PATH, 'r') as f:
            return json.load(f)
    return {}

def generate_clinical_summary(
    age: float,
    sex: str,
    bmi: float,
    sbp: float,
    dbp: float,
    wc: float,
    prs_band: str,
    probability: float,
    binary_prediction: int,
    top_drivers: List[dict]
) -> str:
    # BMI Category
    if bmi < 18.5:
        bmi_cat = "Underweight"
    elif bmi < 24.9:
        bmi_cat = "Normal weight"
    elif bmi < 29.9:
        bmi_cat = "Overweight"
    else:
        bmi_cat = "Obese"

    # BP Category
    if sbp < 120 and dbp < 80:
        bp_cat = "Normal blood pressure"
    elif 120 <= sbp <= 129 and dbp < 80:
        bp_cat = "Elevated blood pressure"
    elif sbp >= 140 or dbp >= 90:
        bp_cat = "Stage 2 Hypertension"
    else:
        bp_cat = "Stage 1 Hypertension"

    risk_label = "Elevated" if binary_prediction == 1 else "Standard"

    drivers_str = ", ".join([d["feature_label"] for d in top_drivers[:3]]) if top_drivers else "standard physiological indicators"

    summary = (
        f"Patient is a {int(age)} year old {sex.lower()} presenting with {bmi_cat.lower()} (BMI {bmi:.1f} kg/m²) "
        f"and {bp_cat.lower()} (BP {int(sbp)}/{int(dbp)} mmHg, Waist Circumference {int(wc)} cm). "
        f"The Predicted PRS profile falls in the '{prs_band.replace('_', ' ').title()}' genomic percentile band. "
        f"Based on the calibrated XGBoost screening model, the patient exhibits an overall {risk_label.upper()} "
        f"Cardiometabolic Risk Profile with an estimated risk probability of {probability:.1%}. "
        f"Primary risk factors identified include: {drivers_str}."
    )
    return summary

def generate_recommendations(
    bmi: float,
    sbp: float,
    dbp: float,
    wc: float,
    sex: str,
    binary_prediction: int
) -> List[str]:
    recs = []

    # Blood Pressure Recommendations
    if sbp >= 140 or dbp >= 90:
        recs.append("Clinical Evaluation Required: Blood pressure meets Stage 2 Hypertension criteria (systolic at or above 140 or diastolic at or above 90 mmHg). Prompt physician consultation for diagnostic workup and potential antihypertensive therapy is advised.")
        recs.append("Sodium Restriction: Recommend limiting dietary sodium intake to under 2,000 mg per day under DASH diet protocol.")
    elif sbp >= 130 or dbp >= 80:
        recs.append("BP Monitoring: Blood pressure indicates Stage 1 Hypertension (systolic 130 to 139 or diastolic 80 to 89 mmHg). Initiate weekly ambulatory BP tracking and lifestyle intervention for 3 months.")
    elif sbp >= 120:
        recs.append("Routine BP Screening: Blood pressure is elevated (120 to 129 over under 80 mmHg). Recommend re-assessment every 6 months with aerobic exercise regimen.")

    # BMI / Abdominal Adiposity Recommendations
    if bmi >= 30:
        recs.append("Weight Management Plan: Class I or II Obesity (BMI at or above 30 kg/m²). Formal weight management program targeting 5% to 10% body weight reduction over 6 months.")
    elif bmi >= 25:
        recs.append("Caloric & Activity Adjustment: Overweight range (BMI 25.0 to 29.9 kg/m²). Target 150 or more minutes of moderate intensity aerobic exercise per week.")

    # Waist Circumference Risk
    is_male = sex.strip().lower() in ['male', 'm']
    if (is_male and wc >= 90) or (not is_male and wc >= 80):
        recs.append("Abdominal Adiposity Target: Waist circumference exceeds South Asian cardiometabolic threshold (at or above 90 cm for males, 80 cm for females). Focus on visceral fat reduction through resistance training and structured dietary counseling.")

    if binary_prediction == 1:
        recs.append("Comprehensive Screening: Due to elevated cardiometabolic risk, evaluate lipid panel (LDL, HDL, Triglycerides), glycemic markers (Fasting Blood Glucose, HbA1c), and renal function.")

    if not recs:
        recs.append("Maintain Healthy Lifestyle: Blood pressure and BMI are within standard reference ranges. Continue balanced nutrition, regular exercise, and annual screening.")

    return recs

def check_abnormal_labs(extracted_labs: Dict[str, float], sex: str) -> List[Dict[str, Any]]:
    config = load_clinical_config()
    ranges = config.get("lab_reference_ranges", {})
    flags = []

    is_male = sex.strip().lower() in ['male', 'm']

    for lab_key, val in extracted_labs.items():
        if val is None:
            continue
        try:
            val_float = float(val)
        except (ValueError, TypeError):
            continue

        # Match HDL based on sex
        if lab_key.upper() == "HDL":
            ref = ranges.get("HDL_Male") if is_male else ranges.get("HDL_Female")
        else:
            ref = ranges.get(lab_key)

        if not ref:
            continue

        is_abnormal = False
        status = "NORMAL"
        msg = ""

        if "max" in ref and val_float > ref["max"]:
            is_abnormal = True
            status = "HIGH"
            msg = f"Extracted value ({val_float} {ref['unit']}) exceeds upper reference limit ({ref['max']} {ref['unit']})."
        elif "min" in ref and val_float < ref["min"]:
            is_abnormal = True
            status = "LOW"
            msg = f"Extracted value ({val_float} {ref['unit']}) is below lower reference limit ({ref['min']} {ref['unit']})."

        if is_abnormal:
            flags.append({
                "lab_name": lab_key.replace("_", " "),
                "value": val_float,
                "unit": ref.get("unit", ""),
                "status": status,
                "reference_range": f"{ref.get('min', 0)} to {ref.get('max', 'N/A')} {ref.get('unit', '')}".strip(),
                "observation": msg,
                "note": "Rule based lab observation (Not used in ML risk model)"
            })

    return flags
