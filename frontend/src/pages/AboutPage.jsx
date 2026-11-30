import React from 'react';
import { Dna, Cpu, Activity, AlertTriangle, ShieldCheck } from 'lucide-react';

export default function AboutPage() {
  return (
    <div className="page-container">

      {/* Header */}
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.8rem', color: '#0f172a', marginBottom: '0.25rem' }}>About KoGN & Research Foundation</h1>
        <p style={{ fontSize: '0.9rem', color: '#64748b' }}>Technical specification, model card metrics, and clinical screening methodology</p>
      </div>

      {/* Overview Grid */}
      <div className="grid-cols-2" style={{ marginBottom: '1.5rem' }}>

        <div className="glass-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <Activity color="var(--kogn-teal)" size={20} />
            <h3 style={{ fontSize: '1.1rem', color: '#0f172a', margin: 0 }}>Project Overview</h3>
          </div>
          <p style={{ fontSize: '0.9rem', color: '#334155', lineHeight: 1.6 }}>
            KoGN is an institutional clinical screening tool engineered for cardiovascular risk estimation in South Asian populations.
            Utilizing epidemiological clinical traits from ICMR INDIAB and genomic reference profiles from the 1000 Genomes South Asian cohort,
            KoGN bridges GWAS effect sizes into clinical workflows without requiring expensive genomic arrays.
          </p>
        </div>

        <div className="glass-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <Dna color="var(--kogn-teal)" size={20} />
            <h3 style={{ fontSize: '1.1rem', color: '#0f172a', margin: 0 }}>Predicted PRS Bridge Methodology</h3>
          </div>
          <p style={{ fontSize: '0.9rem', color: '#334155', lineHeight: 1.6 }}>
            The <strong>Predicted PRS</strong> (Polygenic Risk Score) model infers genetic susceptibility by mapping continuous physiological traits (Systolic BP, Diastolic BP, BMI, Waist Circumference) through attenuated GWAS effect sizes (attenuation factor 0.80 for South Asian applications) standardized against 1000 Genomes SAS percentile bounds.
          </p>
        </div>

      </div>

      {/* Model Performance Card */}
      <div className="glass-panel" style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem' }}>
          <div>
            <h3 style={{ fontSize: '1.1rem', color: '#0f172a' }}>Model Card & Validation Metrics (Held Out Test Set)</h3>
            <span style={{ fontSize: '0.8rem', color: '#64748b' }}>XGBoost Classifier with Isotonic Calibration (n = 500 Indian Cohort)</span>
          </div>
          <span className="badge badge-standard"><ShieldCheck size={14} /> Validated v1.0.0</span>
        </div>

        <div className="grid-cols-4" style={{ marginBottom: '1.5rem' }}>
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', padding: '1rem', borderRadius: '8px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>AUC ROC</div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--kogn-teal)' }}>0.9757</div>
            <div style={{ fontSize: '0.7rem', color: '#64748b' }}>95% CI: [0.941, 0.998]</div>
          </div>

          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', padding: '1rem', borderRadius: '8px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>AUC PR</div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#16a34a' }}>0.9856</div>
            <div style={{ fontSize: '0.7rem', color: '#64748b' }}>Precision Recall Area</div>
          </div>

          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', padding: '1rem', borderRadius: '8px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>Brier Score</div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--kogn-teal)' }}>0.0507</div>
            <div style={{ fontSize: '0.7rem', color: '#64748b' }}>Calibrated Loss</div>
          </div>

          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', padding: '1rem', borderRadius: '8px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.75rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>Sensitivity & Specificity</div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#dc2626' }}>97.1% / 90.0%</div>
            <div style={{ fontSize: '0.7rem', color: '#64748b' }}>MCC: 0.8801</div>
          </div>
        </div>

        <div style={{ fontSize: '0.85rem', color: '#334155', lineHeight: 1.5, background: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <strong>Feature Inputs (6 Required):</strong> Age, Biological Sex, BMI, Waist Circumference, Systolic BP, Diastolic BP.<br />
          <strong>Engineered Features:</strong> Pulse Pressure, Age and SBP Interaction, BMI to Waist Circumference Ratio, Sex Specific Waist Threshold, Age Brackets.<br />
          <strong>Excluded Features (Hard Rules):</strong> Diabetes, Abdominal Obesity, Dyslipidemia (never used in model to prevent circular target leakage).
        </div>
      </div>

      {/* Explainability & Future Work */}
      <div className="grid-cols-2">

        <div className="glass-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <Cpu color="var(--kogn-teal)" size={20} />
            <h3 style={{ fontSize: '1.1rem', color: '#0f172a', margin: 0 }}>SHAP TreeExplainer Attribution</h3>
          </div>
          <p style={{ fontSize: '0.875rem', color: '#334155', lineHeight: 1.6 }}>
            Every prediction executes Shapley Additive Explanations (SHAP) using TreeExplainer.
            SHAP computes exact log odds attributions for individual features, allowing clinicians to trace why a specific patient was classified as Elevated Risk.
          </p>
        </div>

        <div className="glass-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <AlertTriangle color="#d97706" size={20} />
            <h3 style={{ fontSize: '1.1rem', color: '#0f172a', margin: 0 }}>Model Limitations & Future Scope</h3>
          </div>
          <p style={{ fontSize: '0.875rem', color: '#334155', lineHeight: 1.6 }}>
            <strong>Limitations:</strong> The model target is a composite diagnostic proxy (2 or more cardiometabolic diagnoses) rather than longitudinal CVD event tracking.
            <br /><br />
            <strong>Future Scope:</strong> Integration of direct multi omics panels (proteomic and metabolomic biomarker assays) is planned as future work for v2.0 clinical releases.
          </p>
        </div>

      </div>

    </div>
  );
}
