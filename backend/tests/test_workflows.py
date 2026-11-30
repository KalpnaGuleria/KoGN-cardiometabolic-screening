"""Isolated API regressions using fictional clinics and an in-memory store."""

import asyncio
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

from backend.database import connection
from backend.main import app


class ClinicWorkflowTests(unittest.TestCase):
    def setUp(self):
        self.store = tempfile.TemporaryDirectory()
        self.original_path = connection.PERSISTENT_STORE_FILE
        connection.PERSISTENT_STORE_FILE = Path(self.store.name) / "test-store.json"
        connection.db_manager._data = {
            "accounts": [], "patients": [], "reports": [], "assessments": []
        }
        connection.db_manager.db = None
        connection.db_manager.is_mock = True
        self.client = TestClient(app)

    def tearDown(self):
        self.client.close()
        connection.PERSISTENT_STORE_FILE = self.original_path
        connection.db_manager._data = {
            "accounts": [], "patients": [], "reports": [], "assessments": []
        }
        self.store.cleanup()

    def clinic(self, name):
        response = self.client.post("/auth/register", json={
            "clinic_name": name,
            "email": f"{name.lower()}@example.com",
            "password": "TestPassword123!",
        })
        self.assertEqual(response.status_code, 200, response.text)
        return {"Authorization": f"Bearer {response.json()['access_token']}"}

    def patient(self, headers, mrn="TEST-001"):
        response = self.client.post("/patients", headers=headers, json={
            "mrn": mrn, "first_name": "Demo", "last_name": "Patient",
            "age": 45, "sex": "Female", "consent_given": True,
        })
        self.assertEqual(response.status_code, 201, response.text)
        return response.json()["patient_id"]

    @staticmethod
    def assessment(patient_id):
        return {
            "patient_id": patient_id, "Age": 45, "Sex": "Female", "BMI": 27,
            "Waist_Circumference": 90, "Systolic_BP": 126, "Diastolic_BP": 80,
        }

    def test_clinic_isolation_and_prediction_validation(self):
        first = self.clinic("First")
        second = self.clinic("Second")
        patient_id = self.patient(first)
        self.assertEqual(self.client.get("/patients", headers=second).json(), [])
        self.assertEqual(self.client.get(f"/patients/{patient_id}", headers=second).status_code, 404)
        self.assertEqual(self.client.post("/predict", headers=second, json=self.assessment(patient_id)).status_code, 404)
        self.assertEqual(self.client.post("/predict", json=self.assessment(patient_id)).status_code, 401)

        bad_sex = self.assessment(patient_id)
        bad_sex["Sex"] = "Other"
        self.assertEqual(self.client.post("/predict", headers=first, json=bad_sex).status_code, 422)
        bad_pressure = self.assessment(patient_id)
        bad_pressure["Diastolic_BP"] = 126
        self.assertEqual(self.client.post("/predict", headers=first, json=bad_pressure).status_code, 422)
        bad_bmi = self.assessment(patient_id)
        bad_bmi["BMI"] = 70
        self.assertEqual(self.client.post("/predict", headers=first, json=bad_bmi).status_code, 422)
        self.assertEqual(self.client.get("/dashboard/summary", headers=first).json()["total_assessments"], 0)

    def test_patient_screening_dashboard_and_exports(self):
        headers = self.clinic("Clinic")
        patient_id = self.patient(headers)
        self.assertEqual(self.client.post("/patients", headers=headers, json={
            "mrn": "TEST-001", "first_name": "Other", "last_name": "Patient",
            "age": 55, "sex": "Male", "consent_given": True,
        }).status_code, 400)
        response = self.client.post("/predict", headers=headers, json=self.assessment(patient_id))
        self.assertEqual(response.status_code, 200, response.text)
        assessment_id = response.json()["assessment_id"]
        summary = self.client.get("/dashboard/summary", headers=headers).json()
        self.assertEqual(summary["total_patients"], 1)
        self.assertEqual(summary["total_assessments"], 1)
        self.assertEqual(summary["recent_assessments"][0]["assessment_id"], assessment_id)
        self.assertEqual(len(self.client.get(f"/patients/{patient_id}/assessments", headers=headers).json()), 1)
        csv_response = self.client.get("/export/patients/csv", headers=headers)
        self.assertEqual(csv_response.status_code, 200)
        self.assertIn("TEST-001", csv_response.text)
        pdf_response = self.client.get(f"/export/assessment/{assessment_id}/pdf", headers=headers)
        self.assertEqual(pdf_response.status_code, 200)
        self.assertTrue(pdf_response.content.startswith(b"%PDF"))

    def test_consent_and_report_upload_guards(self):
        headers = self.clinic("Safety")
        patient = {
            "mrn": "TEST-002", "first_name": "Demo", "last_name": "Patient",
            "age": 45, "sex": "Female", "consent_given": False,
        }
        self.assertEqual(self.client.post("/patients", headers=headers, json=patient).status_code, 400)
        patient["consent_given"] = True
        patient["sex"] = "Unknown"
        self.assertEqual(self.client.post("/patients", headers=headers, json=patient).status_code, 422)
        self.assertEqual(self.client.get("/patients", headers=headers).json(), [])
        self.assertEqual(self.client.post("/reports/extract", headers=headers, files={
            "file": ("notes.txt", b"not a report", "text/plain")
        }).status_code, 400)
        self.assertEqual(self.client.post("/reports/extract", headers=headers, files={
            "file": ("empty.pdf", b"", "application/pdf")
        }).status_code, 400)
        self.assertEqual(self.client.post("/reports/extract", headers=headers, files={
            "file": ("huge.pdf", b"x" * (10 * 1024 * 1024 + 1), "application/pdf")
        }).status_code, 413)

    def test_cors_restricts_unknown_origins(self):
        allowed = self.client.options("/patients", headers={
            "Origin": "http://127.0.0.1:5173",
            "Access-Control-Request-Method": "GET",
        })
        self.assertEqual(allowed.status_code, 200)
        self.assertEqual(allowed.headers.get("access-control-allow-origin"), "http://127.0.0.1:5173")
        blocked = self.client.options("/patients", headers={
            "Origin": "https://untrusted.example.com",
            "Access-Control-Request-Method": "GET",
        })
        self.assertEqual(blocked.status_code, 400)
        self.assertNotIn("access-control-allow-origin", blocked.headers)

    def test_mongodb_failure_does_not_switch_stores(self):
        with patch.object(connection, "ALLOW_FILE_STORE", False), \
             patch.object(connection, "AsyncIOMotorClient", side_effect=OSError("unavailable")), \
             patch.object(connection.asyncio, "sleep", new_callable=AsyncMock):
            with self.assertRaisesRegex(RuntimeError, "refusing to switch clinic records"):
                asyncio.run(connection.connect_to_db())
        self.assertFalse(connection.db_manager.is_mock)
        with self.assertRaisesRegex(RuntimeError, "Database connection is unavailable"):
            connection.get_collection("accounts")


if __name__ == "__main__":
    unittest.main()
