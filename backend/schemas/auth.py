from pydantic import BaseModel, EmailStr, Field
from typing import Optional

class ClinicRegisterRequest(BaseModel):
    clinic_name: str = Field(..., example="Apollo Heart & Vascular Clinic")
    email: EmailStr = Field(..., example="clinic@apollohealth.com")
    password: str = Field(..., min_length=6, example="SecurePass123!")
    license_id: Optional[str] = Field(None, example="LIC-IND-88492")

class ClinicLoginRequest(BaseModel):
    email: EmailStr = Field(..., example="clinic@apollohealth.com")
    password: str = Field(..., example="SecurePass123!")

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    clinic_name: str
    email: str
