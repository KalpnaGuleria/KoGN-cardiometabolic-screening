# KoGN

**Knowledge of Genome Based Nurturing** · Explainable cardiometabolic risk screening

KoGN is a research prototype for clinical teams. It brings routine measurements, patient history, and an explainable screening estimate into one workspace. The goal is to make early cardiometabolic risk review more structured and easier to discuss with the factors behind each result visible.

## The problem it addresses

A single risk score gives little context on its own. KoGN connects the measurements used for an assessment with the resulting estimate and its contributing factors, so a clinician can review the inputs, interpret the output, and return to earlier assessments from the same patient profile.

## What KoGN provides

- **Patient workspace:** Clinic-specific patient records, consent capture, assessment history, and a dashboard overview.
- **Clinical inputs:** Screening based on age, biological sex, body mass index (BMI), waist circumference, and systolic and diastolic blood pressure.
- **Report review:** Labelled measurements can be extracted from uploaded PDF or image reports, then checked before use. Values can also be entered manually.
- **Explainable results:** A calibrated risk estimate, an inferred polygenic risk score (PRS) proxy, and a breakdown of the factors contributing to the estimate.
- **Follow-up and sharing:** Previous assessments can be revisited, with patient data and assessment reports available for export.

## Screening approach

The backend engineers features from the six entered traits and scores an XGBoost model. Isotonic calibration adjusts the model's probability estimate, while SHAP contributions help show why a result was produced. The clinical workspace is built with React and FastAPI, with MongoDB used for clinic and patient records. Further details on the model and its evaluation are in the [model card](docs/model-card.md).

## Research scope

KoGN is a competition and research prototype. It is not a diagnosis or a clinically validated medical device. Its PRS proxy is inferred from clinical traits, not measured from DNA. The available evaluation is limited, and independent validation and professional review would be required before clinical use.
