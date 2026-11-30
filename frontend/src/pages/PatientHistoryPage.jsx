import React, { useState, useEffect } from 'react';
import { History, Calendar, ChevronRight, ShieldAlert, CheckCircle } from 'lucide-react';
import api from '../services/api';

export default function PatientHistoryPage({ patient, onSelectAssessment }) {
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (patient?.patient_id) {
      fetchHistory(patient.patient_id);
    }
  }, [patient]);

  const fetchHistory = async (patientId) => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get(`/patients/${patientId}/assessments`);
      setAssessments(res.data);
    } catch {
      setError('Failed to load patient historical assessments.');
    } finally {
      setLoading(false);
    }
  };

  if (!patient) {
    return (
      <div className="page-container" style={{ textAlign: 'center', padding: '4rem 1rem' }}>
        <History size={48} color="var(--kogn-teal)" style={{ margin: '0 auto 1rem auto' }} />
        <h2 style={{ color: '#0f172a', marginBottom: '0.5rem' }}>Select a Patient to View History</h2>
        <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
          Navigate to the Patient Roster and click "History" on any patient record to inspect past longitudinal risk assessments.
        </p>
      </div>
    );
  }

  return (
    <div className="page-container">

      {/* Header */}
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.8rem', color: '#0f172a', marginBottom: '0.25rem' }}>Longitudinal Risk History</h1>
        <p style={{ fontSize: '0.9rem', color: '#64748b' }}>
          Patient: <strong style={{ color: '#0f172a' }}>{patient.first_name} {patient.last_name}</strong> (MRN: {patient.mrn}) | Age: {patient.age} | Sex: {patient.sex}
        </p>
      </div>

      {loading ? (
        <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>Loading assessment logs...</div>
      ) : error ? (
        <div style={{ background: '#fef2f2', color: '#dc2626', padding: '1rem', borderRadius: '8px' }}>{error}</div>
      ) : assessments.length === 0 ? (
        <div className="glass-panel" style={{ textAlign: 'center', padding: '3rem' }}>
          <p style={{ color: '#64748b' }}>No previous screening assessments found for this patient.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

          {/* Risk Progression Timeline */}
          {assessments.map((a, idx) => {
            const isHigh = a.binary_prediction === 1;
            return (
              <div key={a.assessment_id || idx} className="glass-panel glass-panel-hover" style={{ padding: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>

                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
                      <Calendar size={16} color="var(--kogn-teal)" />
                      <span style={{ fontSize: '0.9rem', fontWeight: 700, color: '#0f172a' }}>
                        {new Date(a.timestamp).toLocaleString()}
                      </span>
                      <span className="badge badge-prs" style={{ fontSize: '0.7rem' }}>
                        Model: {a.model_version}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginTop: '0.5rem' }}>
                      <span className={`badge ${isHigh ? 'badge-high' : 'badge-standard'}`}>
                        {isHigh ? <ShieldAlert size={14} /> : <CheckCircle size={14} />}
                        {isHigh ? 'ELEVATED RISK' : 'STANDARD RISK'}
                      </span>
                      <span style={{ fontSize: '0.9rem', color: '#334155' }}>
                        Probability: <strong style={{ color: isHigh ? '#dc2626' : '#16a34a' }}>{Math.round(a.probability * 100)}%</strong>
                      </span>
                      <span style={{ fontSize: '0.9rem', color: '#334155' }}>
                        Predicted PRS Band: <strong style={{ color: 'var(--kogn-teal)' }}>{a.prs_band}</strong>
                      </span>
                    </div>
                  </div>

                  <button
                    id={`btn-view-assessment-${a.assessment_id}`}
                    onClick={() => onSelectAssessment(a)}
                    className="btn btn-secondary"
                    style={{ fontSize: '0.825rem', padding: '0.45rem 0.85rem' }}
                  >
                    Inspect Full Assessment <ChevronRight size={14} />
                  </button>

                </div>

                {/* Clinical Summary Snippet */}
                <div style={{ marginTop: '1rem', fontSize: '0.85rem', color: '#475569', background: '#f8fafc', padding: '0.75rem', borderRadius: '6px', borderLeft: '3px solid var(--kogn-teal)' }}>
                  {a.clinical_summary}
                </div>
              </div>
            );
          })}

        </div>
      )}

    </div>
  );
}
