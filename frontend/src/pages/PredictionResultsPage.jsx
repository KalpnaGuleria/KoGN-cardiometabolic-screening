import React, { useState } from 'react';
import { Download, ArrowLeft, ShieldAlert, CheckCircle, Dna, Info, AlertTriangle } from 'lucide-react';
import RiskGauge from '../components/RiskGauge';
import SHAPWaterfall from '../components/SHAPWaterfall';
import ProvenanceBadge from '../components/ProvenanceBadge';
import { downloadProtectedFile } from '../services/download';

export default function PredictionResultsPage({ assessment, onBack }) {
  const [exportError, setExportError] = useState('');
  if (!assessment) {
    return (
      <div className="page-container" style={{ textAlign: 'center', padding: '4rem 1rem' }}>
        <h2 style={{ color: '#0f172a' }}>No assessment data loaded.</h2>
        <button onClick={onBack} className="btn btn-secondary" style={{ marginTop: '1rem' }}>
          <ArrowLeft size={16} /> Back
        </button>
      </div>
    );
  }

  const isHighRisk = assessment.binary_prediction === 1;

  const handlePrintPDF = async () => {
    setExportError('');
    try {
      await downloadProtectedFile(`/export/assessment/${encodeURIComponent(assessment.assessment_id)}/pdf`, `KoGN_Assessment_${assessment.assessment_id}.pdf`);
    } catch {
      setExportError('Could not download this assessment report. Please try again.');
    }
  };

  return (
    <div className="page-container">

      {/* Action Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <button id="btn-back-results" onClick={onBack} className="btn btn-secondary" style={{ padding: '0.5rem 0.85rem' }}>
          <ArrowLeft size={16} /> Back
        </button>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button id="btn-print-pdf" onClick={handlePrintPDF} className="btn btn-primary">
            <Download size={16} />
            Download PDF report
          </button>
        </div>
      </div>
      {exportError && <div role="alert" style={{ marginBottom: '1rem', color: '#9c4434' }}>{exportError}</div>}

      {/* Main Screening Title Banner */}
      <div className="glass-panel" style={{ marginBottom: '1.5rem', background: '#ffffff', borderLeft: isHighRisk ? '6px solid #dc2626' : '6px solid #16a34a' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--kogn-teal)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.2rem' }}>
              Institutional Clinical Assessment Report
            </div>
            {/* Hard Rule 4 Enforced: Cardiometabolic Risk Profile */}
            <h1 style={{ fontSize: '2rem', color: '#0f172a', marginBottom: '0.4rem' }}>
              Cardiometabolic Risk Profile
            </h1>
            <div style={{ fontSize: '0.85rem', color: '#64748b' }}>
              Assessment ID: <span style={{ color: '#0f172a', fontWeight: 700 }}>{assessment.assessment_id}</span> | Time: <span style={{ color: '#334155' }}>{new Date(assessment.timestamp).toLocaleString()}</span> | Processing: <span>{assessment.processing_time_ms} ms</span>
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <span className={`badge ${isHighRisk ? 'badge-high' : 'badge-standard'}`} style={{ padding: '0.5rem 1rem', fontSize: '0.9rem' }}>
              {isHighRisk ? <ShieldAlert size={16} /> : <CheckCircle size={16} />}
              {isHighRisk ? 'ELEVATED CARDIOMETABOLIC RISK' : 'STANDARD CARDIOMETABOLIC RISK'}
            </span>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.4rem' }}>
              Model Version: {assessment.model_version}
            </div>
          </div>
        </div>
      </div>

      {/* Top Grid: Risk Gauge & Predicted PRS */}
      <div className="grid-cols-2" style={{ marginBottom: '1.5rem' }}>

        {/* Card 1: Risk Probability & Threshold */}
        <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
          <h3 style={{ fontSize: '1rem', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem' }}>
            Calibrated Risk Probability
          </h3>
          <RiskGauge
            probability={assessment.probability}
            threshold={assessment.threshold}
            binaryPrediction={assessment.binary_prediction}
          />
          <div style={{ fontSize: '0.825rem', color: '#64748b', textAlign: 'center', maxWidth: '320px', marginTop: '0.5rem' }}>
            Probability calibrated via Isotonic Regression on held-out clinical validation set.
          </div>
        </div>

        {/* Card 2: Predicted PRS Band & Z-Score */}
        <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <Dna color="var(--kogn-teal)" size={20} />
              {/* Hard Rule 5 Enforced: Predicted PRS Terminology */}
              <h3 style={{ fontSize: '1rem', color: 'var(--kogn-teal)', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
                Predicted Polygenic Risk (PRS)
              </h3>
            </div>

            <div style={{ fontSize: '2.5rem', fontFamily: 'Outfit', fontWeight: 800, color: 'var(--kogn-teal)', lineHeight: 1.1, margin: '0.75rem 0' }}>
              {assessment.prs_band} PRS
            </div>

            <div style={{ fontSize: '0.95rem', color: '#334155', marginBottom: '1rem' }}>
              Predicted PRS Z-Score: <strong style={{ color: 'var(--kogn-teal)', fontSize: '1.1rem' }}>{assessment.predicted_prs_z > 0 ? `+${assessment.predicted_prs_z}` : assessment.predicted_prs_z} SD</strong>
            </div>
          </div>

          {/* Hard Rule 5 Enforced: Predicted PRS Disclaimer */}
          <div style={{ background: 'var(--kogn-mist)', border: '1px solid var(--kogn-border)', padding: '0.75rem 1rem', borderRadius: '8px', fontSize: '0.775rem', color: 'var(--kogn-teal-hover)', lineHeight: 1.4 }}>
            <Info size={14} style={{ display: 'inline', marginRight: '0.4rem' }} />
            <strong>Predicted PRS Disclaimer:</strong> Predicted PRS (Polygenic Risk Score) is an inferred genomic risk proxy derived from standard clinical trait profiles using GWAS effect weights; it does not replace direct genomic array testing.
          </div>
        </div>

      </div>

      {/* Interactive SHAP Waterfall Chart */}
      <div className="glass-panel" style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem' }}>
          <div>
            <h3 style={{ fontSize: '1.1rem', color: '#0f172a' }}>Patient-Specific Risk Drivers (SHAP Attribution)</h3>
            <span style={{ fontSize: '0.8rem', color: '#64748b' }}>TreeExplainer log-odds feature attribution for individual patient decision explanation.</span>
          </div>
          <span className="badge badge-prs">SHAP TreeExplainer</span>
        </div>

        <SHAPWaterfall topDrivers={assessment.top_drivers} />
      </div>

      {/* Clinical Summary & Recommendations Grid */}
      <div className="grid-cols-2" style={{ marginBottom: '1.5rem' }}>

        {/* Clinical Summary */}
        <div className="glass-panel">
          <h3 style={{ fontSize: '1.1rem', color: '#0f172a', marginBottom: '0.75rem' }}>Rule-Based Clinical Summary</h3>
          <p style={{ fontSize: '0.9rem', color: '#334155', lineHeight: 1.6 }}>
            {assessment.clinical_summary}
          </p>
        </div>

        {/* BMI & BP Recommendations */}
        <div className="glass-panel">
          <h3 style={{ fontSize: '1.1rem', color: '#0f172a', marginBottom: '0.75rem' }}>Tailored BMI & BP Action Plan</h3>
          <ul style={{ paddingLeft: '1.2rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {assessment.recommendations.map((rec, i) => (
              <li key={i} style={{ fontSize: '0.875rem', color: '#334155', lineHeight: 1.5 }}>
                {rec}
              </li>
            ))}
          </ul>
        </div>

      </div>

      {/* Abnormal Lab Flags (if present) */}
      {assessment.abnormal_lab_flags && assessment.abnormal_lab_flags.length > 0 && (
        <div className="glass-panel" style={{ marginBottom: '1.5rem', border: '1px solid #fecaca', background: '#fef2f2' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <AlertTriangle color="#dc2626" size={20} />
            <h3 style={{ fontSize: '1.1rem', color: '#991b1b', margin: 0 }}>Abnormal Extracted Laboratory Observations</h3>
            <span className="badge badge-high" style={{ marginLeft: 'auto' }}>Rule-Based Observation</span>
          </div>

          <table className="custom-table">
            <thead>
              <tr>
                <th>Lab Parameter</th>
                <th>Measured Value</th>
                <th>Status</th>
                <th>Reference Interval</th>
                <th>Observation Note</th>
              </tr>
            </thead>
            <tbody>
              {assessment.abnormal_lab_flags.map((flag, idx) => (
                <tr key={idx}>
                  <td style={{ fontWeight: 700, color: '#0f172a' }}>{flag.lab_name}</td>
                  <td style={{ fontWeight: 800, color: '#dc2626' }}>{flag.value} {flag.unit}</td>
                  <td>
                    <span className="badge badge-high">{flag.status}</span>
                  </td>
                  <td style={{ color: '#475569' }}>{flag.reference_range}</td>
                  <td style={{ fontSize: '0.8rem', color: '#334155' }}>
                    {flag.observation} <br />
                    <em style={{ color: '#64748b' }}>({flag.note})</em>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Field Provenance Table */}
      <div className="glass-panel">
        <h3 style={{ fontSize: '1rem', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>
          Data Field Provenance
        </h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
          {Object.entries(assessment.field_provenance).map(([key, prov]) => (
            <div key={key} style={{ background: '#f8fafc', padding: '0.5rem 0.85rem', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
              <span style={{ fontSize: '0.8rem', color: '#64748b', marginRight: '0.5rem' }}>{key.replace('_', ' ')}:</span>
              <ProvenanceBadge type={prov} />
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}
