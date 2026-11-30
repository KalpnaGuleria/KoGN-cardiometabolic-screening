# KoGN

**Knowledge of Genome Based Nurturing** · Explainable cardiometabolic risk screening

KoGN is a research prototype for clinical teams. It brings routine measurements into a patient risk profile, shows the factors behind the estimate, and keeps screening history in one workspace. The interface uses a light clinical palette and a consistent KoGN identity across the homepage, account screens, and dashboard.

> **Clinical scope:** KoGN is a screening demonstration, not a diagnosis or a validated medical device. Its predicted polygenic risk score (PRS) is inferred from clinical traits; it is **not** a DNA test or a measured genetic PRS. Do not use its output to make clinical decisions without independent validation and professional review.

## What you can do

- Create a clinic account and sign in with a JWT-protected workspace.
- Add patients after recording consent; each clinic sees only its own roster and assessments.
- Enter six core traits or extract labelled values from a PDF or image report for manual review.
- Run a calibrated XGBoost screening model and inspect the score, predicted PRS band, and SHAP-based contributing factors.
- Review a dashboard, revisit patient assessments, and export a patient CSV or assessment PDF.
- Use **Sign in as a test user** to explore with fictional patient records.

## Try it with Docker

Requirements: Docker with Compose. From the repository root:

```bash
cp .env.example .env
```

Replace `JWT_SECRET_KEY` in `.env` with a unique random value of at least 32 characters, then run:

```bash
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000). The API is at [http://localhost:8000/docs](http://localhost:8000/docs). The Compose stack waits for MongoDB before starting the API. Keep `.env` private.

## Run locally without Docker

Requirements: Python 3.12, Node.js 20.19+ or 22+, npm, and MongoDB listening at `127.0.0.1:27017`. On macOS, XGBoost may also require `libomp` (`brew install libomp`).

```bash
python3.12 -m venv venv
source venv/bin/activate
pip install -r backend/requirements-dev.txt
cd frontend && npm ci && cd ..
bash run.sh
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). The API will stop if MongoDB is unavailable, preventing clinic records from silently switching storage locations. For a separately hosted frontend, set `VITE_API_URL` to the public API origin when building the frontend and set `CORS_ORIGINS` to the exact frontend origin on the API.

## Project layout

```text
artefacts/          Model, calibrator, feature order, and PRS configuration used at runtime
backend/api/        Authentication, patients, screening, reports, dashboard, and exports
backend/auth/       Password hashing and JWT checks
backend/database/   MongoDB connection and clinic data access
backend/inference/  Feature engineering, model scoring, calibration, and explanations
backend/services/   Local PDF/image text extraction
backend/tests/      Isolated API workflow and access-control tests
docs/model-card.md  Evaluation summary and model limitations
frontend/src/      React pages, shared components, styles, and client API
```

The source datasets, local clinic database, backups, virtual environments, generated builds, and duplicate training outputs are excluded. The model artefacts are included so inference runs without the training datasets.

## Model and evaluation

The bundled model uses six entered clinical traits: age, biological sex, BMI, waist circumference, systolic blood pressure, and diastolic blood pressure. The server engineers additional features, estimates a PRS **proxy** from clinical traits, scores an XGBoost model, applies isotonic calibration, and presents SHAP feature contributions. Details are in the [model card](docs/model-card.md).

The recorded internal test set contained **100 samples**. Its AUC-ROC was **0.976**, sensitivity **0.971**, specificity **0.900**, and Brier score **0.051**. These are research results on a small internal split, not external clinical validation. The target is a composite clinical proxy rather than future cardiovascular events, and blood-pressure inputs overlap with one target component.

## Tests

```bash
MPLCONFIGDIR=/tmp/kogn-mpl python -m unittest discover -s backend/tests -v
cd frontend && npm run build && npm run lint
```

The backend tests use a temporary fictional store. They cover authentication, clinic isolation, consent, screening validation, dashboard/history, exports, report-upload guards, and origin restrictions. They do not modify your local MongoDB records.

## Privacy and limitations

- Use only fictional data in a public demonstration. This repository contains no patient database or source cohort records.
- Report extraction in this submission is local and deterministic; missing fields require review and manual entry. Image OCR needs Tesseract (included in the backend container) or Apple's Vision/Swift on macOS.
- The model's PRS output is inferred from clinical measurements and cannot replace genomic testing. The training target and source cohort limit generalization; independent validation in the intended population is required.
- Production use would require a separate security, privacy, regulatory, and clinical validation program. The included clinic login and database scoping do not by themselves establish compliance.
