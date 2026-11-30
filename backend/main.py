from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.database.connection import connect_to_db, close_db
from backend.config.app_config import CORS_ORIGINS
from backend.api.auth import router as auth_router
from backend.api.patients import router as patients_router
from backend.api.reports import router as reports_router
from backend.api.predict import router as predict_router
from backend.api.dashboard import router as dashboard_router
from backend.api.export import router as export_router

app = FastAPI(
    title="KoGN CVD Risk Screening System",
    description="Institutional Clinical Screening System for Cardiometabolic Risk",
    version="1.0.0"
)

# CORS Middleware configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup_db_event():
    await connect_to_db()

@app.on_event("shutdown")
async def shutdown_db_event():
    await close_db()

@app.get("/")
async def root():
    return {
        "status": "ONLINE",
        "system": "KoGN Cardiometabolic Risk Screening Tool",
        "disclaimer": "This is a clinical screening tool and is not intended to provide a medical diagnosis."
    }

# Include API Routers
app.include_router(auth_router)
app.include_router(patients_router)
app.include_router(reports_router)
app.include_router(predict_router)
app.include_router(dashboard_router)
app.include_router(export_router)
