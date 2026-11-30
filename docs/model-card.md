# KoGN model card

## Intended use

Research demonstration of an explainable cardiometabolic **screening** profile for clinical teams. It is not a diagnostic model, not a measured polygenic risk score, and not validated for treatment or triage decisions.

## Inputs and method

The user enters age, biological sex, BMI, waist circumference, systolic blood pressure, and diastolic blood pressure. The backend derives additional features and a **predicted PRS proxy** from those clinical traits. An XGBoost classifier produces a score, an isotonic calibrator adjusts it, and SHAP estimates feature contributions for the individual result. The trained model, calibrator, imputer, scaler, feature order, and threshold are in `artefacts/`.

The original model card records a 500-person clinical dataset and a separate 489-sample South Asian genomic reference dataset. Its split was 300 training, 100 calibration, and 100 internal test samples. Source participant-level datasets are excluded from this public submission.

## Internal evaluation

| Metric | Recorded internal test result |
| --- | ---: |
| AUC-ROC | 0.976 |
| AUC-PR | 0.986 |
| Sensitivity | 0.971 |
| Specificity | 0.900 |
| Accuracy | 0.950 |
| Brier score | 0.051 |

These values come from the bundled model's existing evaluation record. They have not been independently reproduced on an external cohort in this repository.

## Important limitations

- The target is a composite of hypertension, diabetes, abdominal obesity, and dyslipidemia proxies, not future cardiovascular events.
- Blood pressure helps define the hypertension component and is also a model input, creating residual circularity and likely inflating internal performance.
- Dyslipidemia was largely missing in the source data and was imputed as absent; risk may be underestimated.
- The PRS bridge is an inferred proxy based on clinical traits and published association coefficients. It is not a patient genotype or a measured genetic PRS.
- The clinical cohort is small. Calibration, fairness, and performance need prospective external validation in the intended population before any clinical use.

## Interpretation

The score and SHAP factors are aids for review, not medical conclusions. A qualified clinician must assess the patient context, data quality, and limitations before any real-world action.
