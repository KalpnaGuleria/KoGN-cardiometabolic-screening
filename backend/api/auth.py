import uuid
from datetime import datetime
from fastapi import APIRouter, HTTPException, status, Depends
from backend.schemas.auth import ClinicRegisterRequest, ClinicLoginRequest, TokenResponse
from backend.auth.security import hash_password, verify_password, create_access_token
from backend.database.connection import get_collection

router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.post("/register", response_model=TokenResponse)
async def register_clinic(req: ClinicRegisterRequest):
    accounts_coll = get_collection("accounts")

    existing = await accounts_coll.find_one({"email": req.email.lower()})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A clinic account with this email address already exists."
        )

    clinic_id = f"cln_{uuid.uuid4().hex[:10]}"
    hashed_pwd = hash_password(req.password)

    doc = {
        "clinic_id": clinic_id,
        "clinic_name": req.clinic_name,
        "email": req.email.lower(),
        "password_hash": hashed_pwd,
        "license_id": req.license_id or "",
        "created_at": datetime.utcnow().isoformat() + "Z"
    }

    await accounts_coll.insert_one(doc)

    token = create_access_token({"clinic_id": clinic_id, "email": req.email.lower(), "clinic_name": req.clinic_name})
    return TokenResponse(
        access_token=token,
        clinic_name=req.clinic_name,
        email=req.email.lower()
    )

@router.post("/login", response_model=TokenResponse)
async def login_clinic(req: ClinicLoginRequest):
    accounts_coll = get_collection("accounts")
    clinic = await accounts_coll.find_one({"email": req.email.lower()})

    if not clinic or not verify_password(req.password, clinic["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password."
        )

    token = create_access_token({
        "clinic_id": clinic["clinic_id"],
        "email": clinic["email"],
        "clinic_name": clinic["clinic_name"]
    })

    return TokenResponse(
        access_token=token,
        clinic_name=clinic["clinic_name"],
        email=clinic["email"]
    )
