# KoGN

**Knowledge of Genome Based Nurturing**

KoGN is a research prototype for cardiometabolic risk screening. It brings routine clinical measurements into one patient profile and gives clinical teams an explainable view of a screening estimate and the factors behind it.

## What KoGN does

- Organizes clinic-specific patient records and assessment history.
- Uses age, biological sex, BMI, waist circumference, and systolic and diastolic blood pressure to estimate risk.
- Extracts labelled measurements from uploaded reports for review before screening.
- Shows a calibrated risk estimate, an inferred polygenic risk score (PRS) proxy, and contributing factors.
- Provides a dashboard and exportable patient and assessment reports.

The project combines a React clinical workspace with a FastAPI backend, MongoDB, and an XGBoost-based screening model. Its goal is to make early risk review clearer and easier to discuss.

## Research scope

KoGN is a competition and research prototype, not a diagnosis or a clinically validated medical device. The PRS proxy is inferred from clinical traits; it is not measured from DNA. Its results require independent validation and professional review before any clinical use.
