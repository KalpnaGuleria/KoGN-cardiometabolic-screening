from pydantic import BaseModel, Field, model_validator
from typing import Optional, Dict, List, Any, Literal

class AssessmentRequest(BaseModel):
    patient_id: Optional[str] = Field(None, example="pat_91823ab")
    Age: float = Field(..., ge=18.0, le=90.0, example=52.0)
    Sex: Literal["Male", "Female"] = Field(..., example="Male")
    BMI: float = Field(..., ge=13.0, le=60.0, example=28.4)
    Waist_Circumference: float = Field(..., ge=50.0, le=160.0, example=94.0)
    Systolic_BP: float = Field(..., ge=70.0, le=250.0, example=142.0)
    Diastolic_BP: float = Field(..., ge=40.0, le=130.0, example=88.0)
    provenance: Optional[Dict[str, str]] = Field(default_factory=dict)
    extracted_labs: Optional[Dict[str, float]] = Field(default_factory=dict)

    @model_validator(mode="after")
    def validate_blood_pressure(self):
        if self.Diastolic_BP >= self.Systolic_BP:
            raise ValueError("Diastolic blood pressure must be lower than systolic blood pressure.")
        return self

class TopDriver(BaseModel):
    feature: str
    feature_label: str
    patient_value: float
    shap_value: float
    impact: str

class AssessmentResponse(BaseModel):
    assessment_id: str
    patient_id: Optional[str] = None
    timestamp: str
    model_version: str
    processing_time_ms: float
    prediction_status: str
    probability: float
    binary_prediction: int
    threshold: float
    predicted_prs_z: float
    prs_band: str
    top_drivers: List[TopDriver] = []
    shap_values: Dict[str, float] = {}
    abnormal_lab_flags: List[Dict[str, Any]] = []
    field_provenance: Dict[str, str] = {}
    clinical_summary: str
    recommendations: List[str] = []
