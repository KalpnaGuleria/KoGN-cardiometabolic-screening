from typing import List, Optional
from fastapi import APIRouter, HTTPException, status, Depends
from backend.schemas.assessment import AssessmentRequest, AssessmentResponse
from backend.inference.predict import predict
from backend.auth.dependencies import get_current_clinic
from backend.database.connection import get_collection

router = APIRouter(tags=["ML Prediction & Assessments"])

@router.post("/predict", response_model=AssessmentResponse)
async def run_risk_prediction(
    req: AssessmentRequest,
    clinic: dict = Depends(get_current_clinic)
):
    patient_dict = req.model_dump()
    clinic_id = clinic["clinic_id"]

    if req.patient_id:
        patient = await get_collection("patients").find_one({
            "clinic_id": clinic_id, "patient_id": req.patient_id
        })
        if not patient:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Patient record not found in your clinic roster.",
            )

    # Run inference
    result = predict(patient_dict)
    if result.get("prediction_status") != "SUCCESS":
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=result.get("error_message", "Risk prediction is currently unavailable."),
        )
    result["clinic_id"] = clinic_id
    result["patient_id"] = req.patient_id

    # Store assessment document in MongoDB
    assessments_coll = get_collection("assessments")
    await assessments_coll.insert_one(result)

    # Update patient record if patient_id provided
    if req.patient_id:
        patients_coll = get_collection("patients")
        risk_label = "ELEVATED" if result["binary_prediction"] == 1 else "STANDARD"
        is_flagged = (result["binary_prediction"] == 1)

        await patients_coll.update_one(
            {"clinic_id": clinic_id, "patient_id": req.patient_id},
            {"$set": {
                "last_assessment_date": result["timestamp"],
                "last_risk_status": risk_label,
                "last_probability": result["probability"],
                "is_flagged": is_flagged
            }}
        )

    return AssessmentResponse(**result)

@router.get("/patients/{patient_id}/assessments", response_model=List[AssessmentResponse])
async def get_patient_assessments(
    patient_id: str,
    clinic: dict = Depends(get_current_clinic)
):
    assessments_coll = get_collection("assessments")
    clinic_id = clinic["clinic_id"]

    cursor = assessments_coll.find({"clinic_id": clinic_id, "patient_id": patient_id})
    if hasattr(cursor, 'sort'):
        cursor.sort("timestamp", -1)

    raw_items = await cursor.to_list(1000)

    results = []
    for item in raw_items:
        # Strip internal _id
        item.pop("_id", None)
        results.append(AssessmentResponse(**item))

    return results
