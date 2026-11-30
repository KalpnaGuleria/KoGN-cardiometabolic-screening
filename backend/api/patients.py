import uuid
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, HTTPException, status, Depends, Query

from backend.schemas.patient import PatientCreateRequest, PatientResponse
from backend.auth.dependencies import get_current_clinic
from backend.database.connection import get_collection

router = APIRouter(prefix="/patients", tags=["Patient Roster"])

@router.get("", response_model=List[PatientResponse])
async def list_patients(
    search: Optional[str] = Query(None, description="Search by name or MRN"),
    clinic: dict = Depends(get_current_clinic)
):
    clinic_id = clinic["clinic_id"]
    patients_coll = get_collection("patients")
    query = {"clinic_id": clinic_id}
    cursor = patients_coll.find(query)
    raw_patients = await cursor.to_list(1000)

    results = []
    for p in raw_patients:
        # Search filter
        if search:
            s_lower = search.lower()
            full_name = f"{p.get('first_name', '')} {p.get('last_name', '')}".lower()
            mrn = str(p.get('mrn', '')).lower()
            if s_lower not in full_name and s_lower not in mrn:
                continue

        results.append(PatientResponse(
            patient_id=p["patient_id"],
            mrn=p["mrn"],
            first_name=p["first_name"],
            last_name=p["last_name"],
            age=float(p["age"]),
            sex=p["sex"],
            phone=p.get("phone"),
            consent_given=p.get("consent_given", True),
            consent_timestamp=p.get("consent_timestamp", p.get("created_at", "")),
            created_at=p.get("created_at", ""),
            last_assessment_date=p.get("last_assessment_date"),
            last_risk_status=p.get("last_risk_status"),
            last_probability=p.get("last_probability"),
            is_flagged=p.get("is_flagged", False)
        ))

    return results

@router.post("", response_model=PatientResponse, status_code=status.HTTP_201_CREATED)
async def create_patient(
    req: PatientCreateRequest,
    clinic: dict = Depends(get_current_clinic)
):
    if not req.consent_given:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Patient consent is required to create a record and proceed with clinical screening."
        )

    patients_coll = get_collection("patients")
    clinic_id = clinic["clinic_id"]

    # Check for duplicate MRN within clinic
    existing = await patients_coll.find_one({"clinic_id": clinic_id, "mrn": req.mrn.strip()})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"A patient with MRN '{req.mrn}' already exists in your clinic roster."
        )

    patient_id = f"pat_{uuid.uuid4().hex[:10]}"
    now_str = datetime.utcnow().isoformat() + "Z"

    doc = {
        "patient_id": patient_id,
        "clinic_id": clinic_id,
        "mrn": req.mrn.strip(),
        "first_name": req.first_name.strip(),
        "last_name": req.last_name.strip(),
        "age": req.age,
        "sex": req.sex,
        "phone": req.phone or "",
        "consent_given": req.consent_given,
        "consent_timestamp": now_str,
        "created_at": now_str,
        "last_assessment_date": None,
        "last_risk_status": None,
        "last_probability": None,
        "is_flagged": False
    }

    await patients_coll.insert_one(doc)

    return PatientResponse(
        patient_id=patient_id,
        mrn=doc["mrn"],
        first_name=doc["first_name"],
        last_name=doc["last_name"],
        age=doc["age"],
        sex=doc["sex"],
        phone=doc["phone"],
        consent_given=doc["consent_given"],
        consent_timestamp=doc["consent_timestamp"],
        created_at=doc["created_at"],
        last_assessment_date=None,
        last_risk_status=None,
        last_probability=None,
        is_flagged=False
    )

@router.get("/{patient_id}", response_model=PatientResponse)
async def get_patient_details(
    patient_id: str,
    clinic: dict = Depends(get_current_clinic)
):
    patients_coll = get_collection("patients")
    p = await patients_coll.find_one({"clinic_id": clinic["clinic_id"], "patient_id": patient_id})

    if not p:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient record not found in your clinic roster."
        )

    return PatientResponse(
        patient_id=p["patient_id"],
        mrn=p["mrn"],
        first_name=p["first_name"],
        last_name=p["last_name"],
        age=float(p["age"]),
        sex=p["sex"],
        phone=p.get("phone"),
        consent_given=p.get("consent_given", True),
        consent_timestamp=p.get("consent_timestamp", p.get("created_at", "")),
        created_at=p.get("created_at", ""),
        last_assessment_date=p.get("last_assessment_date"),
        last_risk_status=p.get("last_risk_status"),
        last_probability=p.get("last_probability"),
        is_flagged=p.get("is_flagged", False)
    )
