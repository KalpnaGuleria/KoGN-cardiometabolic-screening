from fastapi import APIRouter, Depends
from backend.auth.dependencies import get_current_clinic
from backend.database.connection import get_collection

router = APIRouter(prefix="/dashboard", tags=["Clinic Dashboard"])

@router.get("/summary")
async def get_dashboard_summary(clinic: dict = Depends(get_current_clinic)):
    clinic_id = clinic["clinic_id"]
    patients_coll = get_collection("patients")
    assessments_coll = get_collection("assessments")

    # Fetch patients for authenticated clinic
    p_cursor = patients_coll.find({"clinic_id": clinic_id})
    patients = await p_cursor.to_list(1000)

    total_patients = len(patients)
    flagged_patients = sum(1 for p in patients if p.get("is_flagged", False))

    # Calculate Average Age
    if total_patients > 0:
        avg_age = round(sum(float(p.get("age", 0)) for p in patients) / total_patients, 1)
    else:
        avg_age = 0.0

    # Fetch assessments for authenticated clinic
    a_cursor = assessments_coll.find({"clinic_id": clinic_id})
    assessments = await a_cursor.to_list(1000)

    total_assessments = len(assessments)

    # Calculate Average BMI from assessments or patients
    bmis = []
    for a in assessments:
        if "bmi" in a and a["bmi"] is not None:
            bmis.append(float(a["bmi"]))

    if not bmis:
        for p in patients:
            if "bmi" in p and p["bmi"] is not None:
                bmis.append(float(p["bmi"]))

    avg_bmi = round(sum(bmis) / len(bmis), 1) if bmis else None

    # Calculate PRS Distribution
    prs_counts = {"Very Low": 0, "Low": 0, "Medium": 0, "High": 0, "Very High": 0}
    for a in assessments:
        band = a.get("prs_band", "Medium")
        if band in prs_counts:
            prs_counts[band] += 1
        else:
            prs_counts["Medium"] += 1

    # Recent assessments (last 5 sorted by timestamp)
    recent = []
    sorted_assessments = sorted(assessments, key=lambda x: x.get("timestamp", ""), reverse=True)[:5]
    for a in sorted_assessments:
        recent.append({
            "assessment_id": a.get("assessment_id"),
            "patient_id": a.get("patient_id"),
            "timestamp": a.get("timestamp"),
            "probability": a.get("probability"),
            "binary_prediction": a.get("binary_prediction"),
            "prs_band": a.get("prs_band")
        })

    return {
        "clinic_name": clinic.get("clinic_name", "Clinical Screening System"),
        "total_patients": total_patients,
        "flagged_patients": flagged_patients,
        "total_assessments": total_assessments,
        "average_age": avg_age,
        "average_bmi": avg_bmi,
        "prs_distribution": prs_counts,
        "recent_assessments": recent
    }
