from pydantic import BaseModel, Field
from typing import Optional, Literal
from datetime import datetime

class PatientCreateRequest(BaseModel):
    mrn: str = Field(..., example="MRN-2026-00412")
    first_name: str = Field(..., example="Rajesh")
    last_name: str = Field(..., example="Sharma")
    age: float = Field(..., ge=18, le=90, example=54.0)
    sex: Literal["Male", "Female"] = Field(..., example="Male")
    phone: Optional[str] = Field(None, example="+91 9876543210")
    consent_given: bool = Field(..., example=True)

class PatientResponse(BaseModel):
    patient_id: str
    mrn: str
    first_name: str
    last_name: str
    age: float
    sex: str
    phone: Optional[str] = None
    consent_given: bool
    consent_timestamp: str
    created_at: str
    last_assessment_date: Optional[str] = None
    last_risk_status: Optional[str] = None
    last_probability: Optional[float] = None
    is_flagged: bool = False
