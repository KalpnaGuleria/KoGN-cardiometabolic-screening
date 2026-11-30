import os
import time
import json
import pickle
import uuid
import datetime
from pathlib import Path
from typing import Dict, Any, List

import numpy as np
import pandas as pd

try:
    import xgboost as xgb
except Exception:  # Native OpenMP loading can raise XGBoostError before Python finishes importing.
    xgb = None

try:
    import shap
except Exception:
    shap = None

from backend.config.app_config import ARTEFACTS_DIR, CLINICAL_CONFIG_PATH
from backend.utils.recommendations import (
    generate_clinical_summary,
    generate_recommendations,
    check_abnormal_labs,
    load_clinical_config
)

# Global Cache for Artefacts
_ARTEFACTS_CACHE = {}

def load_artefacts(artefacts_dir: Path = ARTEFACTS_DIR) -> Dict[str, Any]:
    global _ARTEFACTS_CACHE
    if _ARTEFACTS_CACHE:
        return _ARTEFACTS_CACHE

    if not artefacts_dir.exists():
        return {}

    try:
        artefacts = {}

        # Load Config & Specs
        config_file = artefacts_dir / "config.json"
        if config_file.exists():
            with open(config_file, "r") as f:
                artefacts["config"] = json.load(f)

        prs_file = artefacts_dir / "prs_pipeline.json"
        if prs_file.exists():
            with open(prs_file, "r") as f:
                artefacts["prs_pipeline"] = json.load(f)

        features_file = artefacts_dir / "feature_order.json"
        if features_file.exists():
            with open(features_file, "r") as f:
                artefacts["feature_order"] = json.load(f)["final_features"]

        threshold_file = artefacts_dir / "decision_threshold.json"
        if threshold_file.exists():
            with open(threshold_file, "r") as f:
                artefacts["threshold"] = json.load(f)["threshold"]

        # Load Pickles
        imputer_file = artefacts_dir / "continuous_imputer.pkl"
        if imputer_file.exists():
            with open(imputer_file, "rb") as f:
                artefacts["continuous_imputer"] = pickle.load(f)

        scaler_file = artefacts_dir / "trait_scaler.pkl"
        if scaler_file.exists():
            with open(scaler_file, "rb") as f:
                artefacts["trait_scaler"] = pickle.load(f)

        calibrator_file = artefacts_dir / "calibrator.pkl"
        if calibrator_file.exists():
            with open(calibrator_file, "rb") as f:
                artefacts["calibrator"] = pickle.load(f)

        # Load Model (.ubj or sklearn pickle)
        model_ubj = artefacts_dir / "model.ubj"
        model_pkl = artefacts_dir / "model_sklearn.pkl"

        if model_pkl.exists():
            with open(model_pkl, "rb") as f:
                artefacts["model"] = pickle.load(f)
        elif model_ubj.exists() and xgb is not None:
            booster = xgb.Booster()
            booster.load_model(str(model_ubj))
            artefacts["model"] = booster

        # SHAP Explainer
        if "model" in artefacts and shap is not None:
            try:
                artefacts["explainer"] = shap.TreeExplainer(artefacts["model"])
            except Exception:
                artefacts["explainer"] = None

        _ARTEFACTS_CACHE = artefacts
        return artefacts

    except Exception as e:
        print(f"Error loading ML artefacts: {e}")
        return {}

def normalize_sex(sex_str: Any) -> str:
    s = str(sex_str).strip().lower()
    if s in ['male', 'm', '1']:
        return 'Male'
    elif s in ['female', 'f', '0']:
        return 'Female'
    return 'Male'  # default fallback

def assign_prs_group(z: float, bounds: dict) -> str:
    if z < bounds.get('P20', -0.84): return 'very_low'
    if z < bounds.get('P40', -0.25): return 'low'
    if z < bounds.get('P60', 0.25): return 'medium'
    if z < bounds.get('P80', 0.84): return 'high'
    return 'very_high'

def predict(patient: dict) -> dict:
    start_time = time.time()
    timestamp_str = datetime.datetime.utcnow().isoformat() + "Z"
    assessment_id = f"asm_{uuid.uuid4().hex[:12]}"

    # Load Artefacts
    artefacts = load_artefacts()
    if not artefacts or "model" not in artefacts or "feature_order" not in artefacts:
        return {
            "assessment_id": assessment_id,
            "timestamp": timestamp_str,
            "model_version": "Unavailable",
            "processing_time_ms": round((time.time() - start_time) * 1000, 2),
            "prediction_status": "UNAVAILABLE",
            "error_message": "Prediction unavailable: ML model artefacts not loaded or missing in /artefacts.",
            "probability": 0.0,
            "binary_prediction": 0,
            "threshold": 0.50,
            "predicted_prs_z": 0.0,
            "prs_band": "Unknown",
            "top_drivers": [],
            "shap_values": {},
            "abnormal_lab_flags": [],
            "field_provenance": patient.get("provenance", {}),
            "clinical_summary": "Prediction unavailable because ML artefacts are missing.",
            "recommendations": []
        }

    clinical_cfg = load_clinical_config()
    clip_bounds = clinical_cfg.get("clip_bounds", {
        "Age": [18.0, 90.0], "BMI": [13.0, 60.0],
        "Waist_Circumference": [50.0, 160.0],
        "Systolic_BP": [70.0, 250.0], "Diastolic_BP": [40.0, 130.0]
    })

    # Step 1 & 2: Extract & Clip 6 inputs
    age = float(patient.get("Age", 45.0))
    sex = normalize_sex(patient.get("Sex", "Male"))
    bmi = float(patient.get("BMI", 24.5))
    wc = float(patient.get("Waist_Circumference", 82.0))
    sbp = float(patient.get("Systolic_BP", 120.0))
    dbp = float(patient.get("Diastolic_BP", 80.0))

    # Apply clipping
    age = np.clip(age, clip_bounds["Age"][0], clip_bounds["Age"][1])
    bmi = np.clip(bmi, clip_bounds["BMI"][0], clip_bounds["BMI"][1])
    wc = np.clip(wc, clip_bounds["Waist_Circumference"][0], clip_bounds["Waist_Circumference"][1])
    sbp = np.clip(sbp, clip_bounds["Systolic_BP"][0], clip_bounds["Systolic_BP"][1])
    dbp = np.clip(dbp, clip_bounds["Diastolic_BP"][0], clip_bounds["Diastolic_BP"][1])

    # Step 3: Imputation (if continuous imputer present)
    cont_cols = ['BMI', 'Waist_Circumference', 'Systolic_BP', 'Diastolic_BP']
    df_raw = pd.DataFrame([{
        'Age': age, 'Sex': sex, 'BMI': bmi,
        'Waist_Circumference': wc, 'Systolic_BP': sbp, 'Diastolic_BP': dbp
    }])

    if "continuous_imputer" in artefacts:
        df_raw[cont_cols] = artefacts["continuous_imputer"].transform(df_raw[cont_cols])

    # Step 4: Engineer Features
    df_feat = df_raw.copy()
    df_feat['Sex_bin'] = (df_feat['Sex'] == 'Male').astype(int)
    df_feat['Pulse_Pressure'] = df_feat['Systolic_BP'] - df_feat['Diastolic_BP']
    df_feat['Age_SBP_interaction'] = (df_feat['Age'] * df_feat['Systolic_BP']) / 1000.0
    df_feat['BMI_WC_ratio'] = df_feat['Waist_Circumference'] / df_feat['BMI']
    df_feat['WC_sex_risk'] = (
        ((df_feat['Sex'] == 'Male') & (df_feat['Waist_Circumference'] >= 90)) |
        ((df_feat['Sex'] == 'Female') & (df_feat['Waist_Circumference'] >= 80))
    ).astype(int)
    df_feat['Age_middle'] = ((df_feat['Age'] >= 40) & (df_feat['Age'] < 60)).astype(int)
    df_feat['Age_senior'] = (df_feat['Age'] >= 60).astype(int)

    # Step 5: Apply PRS Pipeline
    prs_info = artefacts.get("prs_pipeline", {})
    trait_cols = prs_info.get("trait_cols", ['Systolic_BP', 'Diastolic_BP', 'BMI', 'Waist_Circumference'])
    scaler = artefacts.get("trait_scaler")
    betas = prs_info.get("betas_attenuated", {'Systolic_BP': 0.0256, 'Diastolic_BP': 0.0192, 'BMI': 0.0384, 'Waist_Circumference': 0.0112})
    mu_train = prs_info.get("mu_train", 0.0)
    sigma_train = prs_info.get("sigma_train", 1.0)
    bounds = prs_info.get("percentile_bounds_train", {})

    if scaler is not None:
        z_traits = pd.DataFrame(scaler.transform(df_feat[trait_cols]), columns=trait_cols, index=df_feat.index)
    else:
        # Fallback z-score calculation
        z_traits = df_feat[trait_cols]

    prs_raw = sum(betas[c] * z_traits[c] for c in trait_cols)
    if isinstance(prs_raw, (pd.Series, np.ndarray)):
        prs_raw = float(prs_raw.iloc[0] if isinstance(prs_raw, pd.Series) else prs_raw[0])
    prs_z = float((prs_raw - mu_train) / sigma_train) if sigma_train > 0 else 0.0
    prs_band = assign_prs_group(prs_z, bounds)
    group_num_map = {'very_low': 1, 'low': 2, 'medium': 3, 'high': 4, 'very_high': 5}
    prs_group_num = group_num_map.get(prs_band, 3)

    df_feat['PRS_predicted_z'] = prs_z
    df_feat['prs_group_num'] = prs_group_num

    # Step 6: Order Features strictly per feature_order.json
    feature_order = artefacts["feature_order"]
    X_input = df_feat[feature_order]

    # Step 7: Model Scoring
    model = artefacts["model"]
    if hasattr(model, "predict_proba"):
        raw_prob = float(model.predict_proba(X_input)[:, 1][0])
    else:
        dmatrix = xgb.DMatrix(X_input)
        raw_prob = float(model.predict(dmatrix)[0])

    # Step 8: Isotonic Calibration
    calibrator = artefacts.get("calibrator")
    if calibrator is not None:
        calibrated_prob = float(calibrator.predict([raw_prob])[0])
    else:
        calibrated_prob = raw_prob

    # Step 9: Decision Threshold
    threshold = float(artefacts.get("threshold", 0.589))
    binary_prediction = 1 if calibrated_prob >= threshold else 0

    # Step 10: SHAP Calculations
    shap_dict = {}
    top_drivers = []

    explainer = artefacts.get("explainer")
    if explainer is not None:
        try:
            shap_vals = explainer.shap_values(X_input)
            if isinstance(shap_vals, list):
                shap_vals = shap_vals[1]  # positive class
            shap_row = shap_vals[0]

            feature_labels_map = {
                "Age": "Patient Age",
                "Sex_bin": "Biological Sex",
                "BMI": "Body Mass Index (BMI)",
                "Waist_Circumference": "Waist Circumference",
                "Systolic_BP": "Systolic Blood Pressure",
                "Diastolic_BP": "Diastolic Blood Pressure",
                "Pulse_Pressure": "Pulse Pressure (SBP - DBP)",
                "Age_SBP_interaction": "Age × SBP Interaction",
                "BMI_WC_ratio": "Waist-to-BMI Ratio",
                "WC_sex_risk": "Sex-Specific Waist Threshold",
                "Age_middle": "Middle Age Category (40-60)",
                "Age_senior": "Senior Age Category (60+)",
                "PRS_predicted_z": "Predicted Polygenic Risk (PRS)",
                "prs_group_num": "Predicted PRS Percentile Band"
            }

            drivers_list = []
            for feat_name, s_val in zip(feature_order, shap_row):
                s_val_float = float(s_val)
                shap_dict[feat_name] = round(s_val_float, 4)

                patient_val = float(X_input[feat_name].iloc[0])
                label = feature_labels_map.get(feat_name, feat_name)

                drivers_list.append({
                    "feature": feat_name,
                    "feature_label": label,
                    "patient_value": round(patient_val, 2),
                    "shap_value": round(s_val_float, 4),
                    "impact": "increases_risk" if s_val_float > 0 else "decreases_risk",
                    "abs_shap": abs(s_val_float)
                })

            # Sort by absolute SHAP impact
            drivers_list.sort(key=lambda x: x["abs_shap"], reverse=True)
            top_drivers = drivers_list[:5]

        except Exception as e:
            print(f"SHAP calculation error: {e}")

    # Generate Rule-based Summaries & Recommendations
    clinical_summary = generate_clinical_summary(
        age=age, sex=sex, bmi=bmi, sbp=sbp, dbp=dbp, wc=wc,
        prs_band=prs_band, probability=calibrated_prob,
        binary_prediction=binary_prediction, top_drivers=top_drivers
    )

    recommendations = generate_recommendations(
        bmi=bmi, sbp=sbp, dbp=dbp, wc=wc, sex=sex,
        binary_prediction=binary_prediction
    )

    # Rule-based Lab Flags (P2)
    extracted_labs = patient.get("extracted_labs", {})
    abnormal_lab_flags = check_abnormal_labs(extracted_labs, sex)

    # Provenance
    provenance = patient.get("provenance", {
        "Age": "manual", "Sex": "manual", "BMI": "manual",
        "Waist_Circumference": "manual", "Systolic_BP": "manual", "Diastolic_BP": "manual"
    })

    processing_time_ms = round((time.time() - start_time) * 1000, 2)

    return {
        "assessment_id": assessment_id,
        "timestamp": timestamp_str,
        "model_version": "v1.0.0-open",
        "processing_time_ms": processing_time_ms,
        "prediction_status": "SUCCESS",
        "age": age,
        "bmi": bmi,
        "probability": round(calibrated_prob, 4),
        "binary_prediction": binary_prediction,
        "threshold": round(threshold, 4),
        "predicted_prs_z": round(prs_z, 4),
        "prs_band": prs_band.replace("_", " ").title(),
        "top_drivers": top_drivers,
        "shap_values": shap_dict,
        "abnormal_lab_flags": abnormal_lab_flags,
        "field_provenance": provenance,
        "clinical_summary": clinical_summary,
        "recommendations": recommendations
    }
