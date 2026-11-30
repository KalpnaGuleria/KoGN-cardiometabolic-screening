import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent.parent
ARTEFACTS_DIR = Path(os.getenv("ARTEFACTS_DIR", BASE_DIR / "artefacts"))

MONGODB_URL = os.getenv("MONGODB_URL", "mongodb://localhost:27017")
DATABASE_NAME = os.getenv("DATABASE_NAME", "kogn_cvd_db")
ENVIRONMENT = os.getenv("ENVIRONMENT", "development").lower()
CORS_ORIGINS = [origin.strip() for origin in os.getenv(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000",
).split(",") if origin.strip()]

JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "kogn_cvd_secret_key_super_secure_clinical_2026")
if ENVIRONMENT == "production" and (
    JWT_SECRET_KEY == "kogn_cvd_secret_key_super_secure_clinical_2026"
    or JWT_SECRET_KEY.startswith("replace-this-")
    or len(JWT_SECRET_KEY) < 32
):
    raise RuntimeError("Set a unique JWT_SECRET_KEY of at least 32 characters in production.")
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24 hours

CLINICAL_CONFIG_PATH = Path(__file__).resolve().parent / "clinical_config.json"
