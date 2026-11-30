import React, { useState } from 'react';
import { Edit3, Upload, AlertTriangle, ArrowRight, FileText, RefreshCw, AlertCircle, ShieldCheck, Lock } from 'lucide-react';
import api from '../services/api';
import ProvenanceBadge from '../components/ProvenanceBadge';
import CustomSelect from '../components/CustomSelect';

export default function NewAssessmentPage({ selectedPatient, onPredictionComplete }) {
  const [activeWorkflow, setActiveWorkflow] = useState('manual'); // 'manual' or 'upload'
  const [loading, setLoading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState('');

  // 6 Model Inputs State (Empty by default, with HTML placeholders as examples)
  const [age, setAge] = useState(selectedPatient?.age !== undefined ? String(selectedPatient.age) : '');
  const [sex, setSex] = useState(selectedPatient?.sex || 'Male');
  const [bmi, setBmi] = useState('');
  const [wc, setWc] = useState('');
  const [sbp, setSbp] = useState('');
  const [dbp, setDbp] = useState('');

  const sexOptions = [
    { value: 'Male', label: 'Male' },
    { value: 'Female', label: 'Female' }
  ];

  // Field Provenance State
  const [provenance, setProvenance] = useState({
    Age: 'manual', Sex: 'manual', BMI: 'manual',
    Waist_Circumference: 'manual', Systolic_BP: 'manual', Diastolic_BP: 'manual'
  });

  // Extracted Lab Flags
  const [extractedLabs, setExtractedLabs] = useState({});
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [missingFields, setMissingFields] = useState([]);

  // Validation / Flagging Logic
  const validationErrors = [];
  const numAge = age === '' ? NaN : parseFloat(age);
  const numBmi = bmi === '' ? NaN : parseFloat(bmi);
  const numWc = wc === '' ? NaN : parseFloat(wc);
  const numSbp = sbp === '' ? NaN : parseFloat(sbp);
  const numDbp = dbp === '' ? NaN : parseFloat(dbp);

  // Field Validation Checks
  if (age !== '') {
    if (isNaN(numAge) || numAge < 18 || numAge > 90) {
      validationErrors.push('Age must be between 18 and 90 years.');
    }
  }
  if (bmi !== '') {
    if (isNaN(numBmi) || numBmi < 13 || numBmi > 60) {
      validationErrors.push('BMI must be between 13.0 and 60.0 kg/m².');
    }
  }
  if (wc !== '') {
    if (isNaN(numWc) || numWc < 50 || numWc > 160) {
      validationErrors.push('Waist Circumference must be between 50.0 and 160.0 cm.');
    }
  }
  if (sbp !== '') {
    if (isNaN(numSbp) || numSbp < 70 || numSbp > 250) {
      validationErrors.push('Systolic BP must be between 70 and 250 mmHg.');
    }
  }
  if (dbp !== '') {
    if (isNaN(numDbp) || numDbp < 40 || numDbp > 130) {
      validationErrors.push('Diastolic BP must be between 40 and 130 mmHg.');
    }
  }
  if (!isNaN(numSbp) && !isNaN(numDbp) && numDbp >= numSbp) {
    validationErrors.push('Diastolic BP must be strictly less than Systolic BP.');
  }

  // Handle PDF/Image File Upload Extraction
  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setExtracting(true);
    setError('');
    setUploadedFileName(file.name);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await api.post('/reports/extract', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      const data = res.data;
      const extracted = data.extracted_values;
      const newProv = { ...provenance };

      if (extracted.Age !== undefined) { setAge(String(extracted.Age)); newProv.Age = 'extracted'; }
      if (extracted.Sex !== undefined) { setSex(extracted.Sex); newProv.Sex = 'extracted'; }
      if (extracted.BMI !== undefined) { setBmi(String(extracted.BMI)); newProv.BMI = 'extracted'; }
      if (extracted.Waist_Circumference !== undefined) { setWc(String(extracted.Waist_Circumference)); newProv.Waist_Circumference = 'extracted'; }
      if (extracted.Systolic_BP !== undefined) { setSbp(String(extracted.Systolic_BP)); newProv.Systolic_BP = 'extracted'; }
      if (extracted.Diastolic_BP !== undefined) { setDbp(String(extracted.Diastolic_BP)); newProv.Diastolic_BP = 'extracted'; }

      setProvenance(newProv);
      setExtractedLabs(data.extracted_labs || {});
      setMissingFields(data.missing_fields || []);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to extract report data.');
    } finally {
      setExtracting(false);
    }
  };

  const handleSubmitInference = async (e) => {
    e.preventDefault();

    // Ensure all required fields are provided
    if (!age || !bmi || !wc || !sbp || !dbp) {
      setError('Please fill in all 6 required clinical trait fields before executing risk screening.');
      return;
    }

    if (validationErrors.length > 0) return;

    setError('');
    setLoading(true);

    try {
      const payload = {
        patient_id: selectedPatient?.patient_id || null,
        Age: numAge,
        Sex: sex,
        BMI: numBmi,
        Waist_Circumference: numWc,
        Systolic_BP: numSbp,
        Diastolic_BP: numDbp,
        provenance,
        extracted_labs: extractedLabs
      };

      const res = await api.post('/predict', payload);
      onPredictionComplete(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Prediction failed. Check model artefacts and inputs.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-container">

      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.8rem', color: '#0f172a', marginBottom: '0.25rem' }}>Cardiometabolic Risk Screening</h1>
        <p style={{ fontSize: '0.85rem', color: '#64748b' }}>
          {selectedPatient ? `Patient: ${selectedPatient.first_name} ${selectedPatient.last_name} (${selectedPatient.mrn})` : 'Anonymous Clinical Assessment Session'}
        </p>
      </div>

      {/* Assessment Portal Options (Manual Data Entry & Analyse Reports) */}
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
        <button
          type="button"
          id="tab-manual-entry"
          onClick={() => setActiveWorkflow('manual')}
          className={`btn ${activeWorkflow === 'manual' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ flex: 1, padding: '0.85rem' }}
        >
          <Edit3 size={18} />
          Manual Data Entry
        </button>
        <button
          type="button"
          id="tab-report-upload"
          onClick={() => setActiveWorkflow('upload')}
          className={`btn ${activeWorkflow === 'upload' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ flex: 1, padding: '0.85rem' }}
        >
          <Upload size={18} />
          Analyse Reports
        </button>
      </div>

      {error && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', padding: '1rem', borderRadius: '8px', marginBottom: '1.5rem', fontSize: '0.85rem' }}>
          <AlertCircle size={16} style={{ display: 'inline', marginRight: '0.4rem' }} />
          {error}
        </div>
      )}

      {/* Flagging Error Callout */}
      {validationErrors.length > 0 && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', padding: '0.85rem 1rem', borderRadius: '8px', marginBottom: '1.5rem', fontSize: '0.85rem' }}>
          <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.3rem' }}>
            <AlertCircle size={16} /> Clinical Input Validation Flagged ({validationErrors.length})
          </div>
          <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
            {validationErrors.map((errItem, idx) => (
              <li key={idx}>{errItem}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Analyse Reports (Upload Zone) */}
      {activeWorkflow === 'upload' && (
        <div className="glass-panel" style={{ marginBottom: '1.5rem', borderStyle: 'dashed', borderColor: 'var(--kogn-teal)', background: 'var(--kogn-mist)' }}>
          <div style={{ textAlign: 'center', padding: '1.5rem' }}>
            <FileText size={40} color="var(--kogn-teal)" style={{ margin: '0 auto 1rem auto' }} />
            <h3 style={{ fontSize: '1.1rem', color: '#0f172a', marginBottom: '0.5rem' }}>Analyse Pathology / Lab Reports</h3>
            <p style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '1rem' }}>
              Upload patient PDF or image report for automated feature extraction and observation parsing.
            </p>

            <input
              id="file-upload-input"
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              onChange={handleFileUpload}
              style={{ display: 'none' }}
            />

            <button
              type="button"
              id="btn-trigger-upload"
              onClick={() => document.getElementById('file-upload-input').click()}
              className="btn btn-secondary"
              disabled={extracting}
            >
              {extracting ? <RefreshCw className="animate-spin" size={16} /> : <Upload size={16} />}
              {extracting ? 'Processing OCR & Text Parsing...' : 'Select PDF or Image Report'}
            </button>

            {uploadedFileName && (
              <div style={{ marginTop: '1rem', fontSize: '0.75rem', color: 'var(--kogn-teal)', fontWeight: 700 }}>
                Analyzed Report: {uploadedFileName}
              </div>
            )}

            {/* Upload Privacy Disclaimer */}
            <div style={{ background: '#ffffff', border: '1px solid var(--kogn-border)', borderRadius: '8px', padding: '0.65rem 0.9rem', marginTop: '1.25rem', fontSize: '0.75rem', color: 'var(--kogn-teal-hover)', display: 'flex', alignItems: 'center', gap: '0.5rem', textAlign: 'left' }}>
              <ShieldCheck size={16} color="var(--kogn-teal)" style={{ flexShrink: 0 }} />
              <span><strong>Privacy & Security:</strong> Patient data is safe, secure, and privacy-maintained.</span>
            </div>
          </div>

          {missingFields.length > 0 && (
            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', color: '#b45309', padding: '0.85rem', borderRadius: '8px', marginTop: '1rem', fontSize: '0.75rem' }}>
              <AlertTriangle size={14} style={{ display: 'inline', marginRight: '0.4rem' }} />
              <strong>Missing Fields Flagged:</strong> {missingFields.join(', ')}.
            </div>
          )}
        </div>
      )}

      {/* 6 Required Model Inputs Form */}
      <form onSubmit={handleSubmitInference} className="glass-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.75rem' }}>
          <div>
            <h3 style={{ fontSize: '1.1rem', color: '#0f172a' }}>Clinical Trait Inputs</h3>
            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Fill in the 6 clinical parameters. Example values shown in grey placeholders.</span>
          </div>
          <span className="badge badge-prs">Model Evaluator</span>
        </div>

        <div className="grid-cols-3">

          {/* 1. Age */}
          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
              <label className="form-label" style={{ margin: 0 }}>Age (years)</label>
              <ProvenanceBadge type={provenance.Age} />
            </div>
            <input
              id="input-age"
              type="number"
              min="18"
              max="90"
              required
              className="form-control"
              style={{ borderColor: (age !== '' && (numAge < 18 || numAge > 90)) ? '#dc2626' : undefined }}
              placeholder="e.g. 52"
              value={age}
              onChange={(e) => { setAge(e.target.value); setProvenance({ ...provenance, Age: 'manual' }); }}
            />
            <span style={{ fontSize: '0.7rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>
              Example: 52 yrs (Range: 18 – 90)
            </span>
          </div>

          {/* 2. Sex */}
          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
              <label className="form-label" style={{ margin: 0 }}>Biological Sex</label>
              <ProvenanceBadge type={provenance.Sex} />
            </div>
            <CustomSelect
              id="input-sex"
              options={sexOptions}
              value={sex}
              onChange={(val) => { setSex(val); setProvenance({ ...provenance, Sex: 'manual' }); }}
            />
            <span style={{ fontSize: '0.7rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>
              Example option: Male / Female
            </span>
          </div>

          {/* 3. BMI */}
          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
              <label className="form-label" style={{ margin: 0 }}>BMI (kg/m²)</label>
              <ProvenanceBadge type={provenance.BMI} />
            </div>
            <input
              id="input-bmi"
              type="number"
              min="13.0"
              max="60.0"
              step="0.1"
              required
              className="form-control"
              style={{ borderColor: (!isNaN(numBmi) && (numBmi < 13 || numBmi > 60)) ? '#dc2626' : undefined }}
              placeholder="e.g. 26.4"
              value={bmi}
              onChange={(e) => { setBmi(e.target.value); setProvenance({ ...provenance, BMI: 'manual' }); }}
            />
            <span style={{ fontSize: '0.7rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>
              Example: 26.4 kg/m² (Range: 13.0 – 60.0)
            </span>
          </div>

          {/* 4. Waist Circumference */}
          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
              <label className="form-label" style={{ margin: 0 }}>Waist Circumference (cm)</label>
              <ProvenanceBadge type={provenance.Waist_Circumference} />
            </div>
            <input
              id="input-waist"
              type="number"
              min="50.0"
              max="160.0"
              step="0.5"
              required
              className="form-control"
              style={{ borderColor: (!isNaN(numWc) && (numWc < 50 || numWc > 160)) ? '#dc2626' : undefined }}
              placeholder="e.g. 88.0"
              value={wc}
              onChange={(e) => { setWc(e.target.value); setProvenance({ ...provenance, Waist_Circumference: 'manual' }); }}
            />
            <span style={{ fontSize: '0.7rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>
              Example: 88.0 cm (Range: 50.0 – 160.0)
            </span>
          </div>

          {/* 5. Systolic BP */}
          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
              <label className="form-label" style={{ margin: 0 }}>Systolic BP (mmHg)</label>
              <ProvenanceBadge type={provenance.Systolic_BP} />
            </div>
            <input
              id="input-sbp"
              type="number"
              min="70"
              max="250"
              step="1"
              required
              className="form-control"
              style={{ borderColor: (!isNaN(numSbp) && (numSbp < 70 || numSbp > 250)) ? '#dc2626' : undefined }}
              placeholder="e.g. 138"
              value={sbp}
              onChange={(e) => { setSbp(e.target.value); setProvenance({ ...provenance, Systolic_BP: 'manual' }); }}
            />
            <span style={{ fontSize: '0.7rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>
              Example: 138 mmHg (Range: 70 – 250)
            </span>
          </div>

          {/* 6. Diastolic BP */}
          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
              <label className="form-label" style={{ margin: 0 }}>Diastolic BP (mmHg)</label>
              <ProvenanceBadge type={provenance.Diastolic_BP} />
            </div>
            <input
              id="input-dbp"
              type="number"
              min="40"
              max="130"
              step="1"
              required
              className="form-control"
              style={{ borderColor: (!isNaN(numDbp) && (numDbp < 40 || numDbp > 130 || numDbp >= numSbp)) ? '#dc2626' : undefined }}
              placeholder="e.g. 86"
              value={dbp}
              onChange={(e) => { setDbp(e.target.value); setProvenance({ ...provenance, Diastolic_BP: 'manual' }); }}
            />
            <span style={{ fontSize: '0.7rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>
              Example: 86 mmHg (Must be &lt; SBP)
            </span>
          </div>

        </div>

        {/* Form Privacy Disclaimer & Action Button */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '0.55rem 0.85rem', fontSize: '0.75rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Lock size={14} color="#16a34a" />
            <span>Review the inputs before sending them to the clinic server.</span>
          </div>

          <button
            id="btn-run-inference"
            type="submit"
            disabled={loading || validationErrors.length > 0}
            className="btn btn-primary"
            style={{ padding: '0.85rem 2rem', fontSize: '0.95rem' }}
          >
            {loading ? 'Evaluating Model & SHAP...' : 'Execute Risk Screening'}
            <ArrowRight size={18} />
          </button>
        </div>
      </form>

    </div>
  );
}
