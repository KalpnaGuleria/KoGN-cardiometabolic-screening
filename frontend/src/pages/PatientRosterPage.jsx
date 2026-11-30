import React, { useState, useEffect, useCallback } from 'react';
import { Users, Search, UserPlus, AlertCircle, FileSpreadsheet, ChevronRight, CheckCircle2, Lock } from 'lucide-react';
import api from '../services/api';
import { downloadProtectedFile } from '../services/download';
import CustomSelect from '../components/CustomSelect';

export default function PatientRosterPage({ onSelectPatient, onStartAssessment }) {
  const [patients, setPatients] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [exportError, setExportError] = useState('');

  // Add Patient Form State (Empty by default with example placeholders)
  const [mrn, setMrn] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [age, setAge] = useState('');
  const [sex, setSex] = useState('Male');
  const [phone, setPhone] = useState('');
  const [consentGiven, setConsentGiven] = useState(true);

  const sexOptions = [
    { value: 'Male', label: 'Male' },
    { value: 'Female', label: 'Female' }
  ];

  const fetchPatients = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError('');
      const res = await api.get(`/patients${searchQuery ? `?search=${encodeURIComponent(searchQuery)}` : ''}`);
      setPatients(res.data);
    } catch (err) {
      console.error(err);
      setLoadError('Could not load patients. Check the clinic connection and try again.');
    } finally {
      setLoading(false);
    }
  }, [searchQuery]);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);

  const handleAddPatient = async (e) => {
    e.preventDefault();
    setError('');

    // 1. Check MRN
    if (!mrn.trim()) {
      setError('Medical Record Number (MRN) is required.');
      return;
    }

    // 2. Check the supported age range.
    const numAge = parseFloat(age);
    if (!age || isNaN(numAge) || numAge < 18 || numAge > 90) {
      setError('Patient age must be between 18 and 90 years.');
      return;
    }

    // 3. Check Phone Number (10 digits if provided)
    if (phone.trim()) {
      const cleanPhone = phone.trim().replace(/[\s()+-]/g, '');
      if (!/^\d{10}$/.test(cleanPhone)) {
        setError('Phone number must be a valid 10-digit number (e.g. 9876543210).');
        return;
      }
    }

    // 4. Check Consent
    if (!consentGiven) {
      setError('Patient consent is required before adding a patient to the screening roster.');
      return;
    }

    try {
      await api.post('/patients', {
        mrn: mrn.trim(),
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        age: numAge,
        sex,
        phone: phone.trim(),
        consent_given: consentGiven
      });

      setShowAddModal(false);
      setMrn(''); setFirstName(''); setLastName(''); setAge(''); setPhone('');
      fetchPatients();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to add patient.');
    }
  };

  const handleExportCSV = async () => {
    setExportError('');
    try {
      await downloadProtectedFile('/export/patients/csv', 'KoGN_Patient_Roster.csv');
    } catch {
      setExportError('Could not export the patient roster. Please try again.');
    }
  };

  const flaggedCount = patients.filter((p) => p.is_flagged).length;
  const metricValue = (value) => loadError ? '—' : value;

  return (
    <div className="page-container">

      {/* Header & Metrics */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ fontSize: '1.8rem', color: '#0f172a', marginBottom: '0.25rem' }}>Patient Roster</h1>
          <p style={{ fontSize: '0.85rem', color: '#64748b' }}>Clinic patient records & cardiometabolic risk screening statuses</p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
          <button id="btn-export-csv" onClick={handleExportCSV} className="btn btn-secondary">
            <FileSpreadsheet size={16} />
            Export CSV
          </button>
          <button id="btn-add-patient-modal" onClick={() => setShowAddModal(true)} className="btn btn-primary">
            <UserPlus size={16} />
            Add Patient
          </button>
        </div>
      </div>

      {exportError && <div role="alert" style={{ marginBottom: '1rem', color: '#9c4434' }}>{exportError}</div>}
      {loadError && <div role="alert" style={{ marginBottom: '1rem', color: '#9c4434' }}>{loadError} <button type="button" onClick={fetchPatients}>Retry</button></div>}

      {/* Metrics Cards */}
      <div className="grid-cols-3" style={{ marginBottom: '2rem' }}>
        <div className="glass-panel">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>{searchQuery ? 'Matching Patients' : 'Total Roster'}</span>
            <Users size={20} color="var(--kogn-teal)" />
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#0f172a', marginTop: '0.5rem' }}>{metricValue(patients.length)}</div>
        </div>

        <div className="glass-panel">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Flagged Elevated Risk</span>
            <AlertCircle size={20} color="#dc2626" />
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#dc2626', marginTop: '0.5rem' }}>{metricValue(flaggedCount)}</div>
        </div>

        <div className="glass-panel">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Standard Risk</span>
            <CheckCircle2 size={20} color="#16a34a" />
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#16a34a', marginTop: '0.5rem' }}>{metricValue(patients.filter((patient) => patient.last_risk_status === 'STANDARD').length)}</div>
        </div>
      </div>

      {/* Privacy Notice Banner */}
      <div style={{ background: 'var(--kogn-mist)', border: '1px solid var(--kogn-border)', borderRadius: '8px', padding: '0.6rem 0.9rem', marginBottom: '1.5rem', fontSize: '0.775rem', color: 'var(--kogn-teal-hover)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <Lock size={15} color="var(--kogn-teal)" />
        <span>Only enter patient information you are authorized to handle.</span>
      </div>

      {/* Search Bar */}
      <div className="glass-panel" style={{ padding: '1rem', marginBottom: '1.5rem' }}>
        <div style={{ position: 'relative' }}>
          <Search size={18} color="#64748b" style={{ position: 'absolute', left: '14px', top: '14px' }} />
          <input
            id="input-search-patients"
            type="text"
            className="form-control"
            style={{ paddingLeft: '2.75rem' }}
            placeholder="Search patients by Name or Medical Record Number (MRN)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Roster Table */}
      <div className="glass-panel" style={{ padding: 0, overflowX: 'auto' }}>
        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>Loading patient roster...</div>
        ) : loadError ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>The roster is unavailable. Use Retry above to reload it.</div>
        ) : patients.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
            No patient records found. Click "Add Patient" to register a new clinical patient.
          </div>
        ) : (
          <table className="custom-table" id="table-patient-roster">
            <thead>
              <tr>
                <th>MRN</th>
                <th>Patient Name</th>
                <th>Age / Sex</th>
                <th>Consent Status</th>
                <th>Last Risk Profile</th>
                <th>Last Assessment</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {patients.map((patient) => {
                const isFlagged = patient.is_flagged;
                return (
                  <tr key={patient.patient_id} id={`patient-row-${patient.patient_id}`}>
                    <td style={{ fontWeight: 700, color: 'var(--kogn-teal)' }}>{patient.mrn}</td>
                    <td style={{ fontWeight: 700, color: '#0f172a' }}>{patient.first_name} {patient.last_name}</td>
                    <td style={{ color: '#334155' }}>{patient.age} yrs / {patient.sex}</td>
                    <td>
                      <span className="badge badge-standard">
                        <CheckCircle2 size={12} /> Consent Captured
                      </span>
                    </td>
                    <td>
                      {patient.last_risk_status ? (
                        <span className={`badge ${isFlagged ? 'badge-high' : 'badge-standard'}`}>
                          {patient.last_risk_status} ({Math.round((patient.last_probability || 0) * 100)}%)
                        </span>
                      ) : (
                        <span style={{ color: '#94a3b8', fontSize: '0.75rem' }}>Unscreened</span>
                      )}
                    </td>
                    <td style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                      {patient.last_assessment_date ? new Date(patient.last_assessment_date).toLocaleDateString() : '—'}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                        <button
                          id={`btn-assess-${patient.patient_id}`}
                          onClick={() => onStartAssessment(patient)}
                          className="btn btn-primary"
                          style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                        >
                          Screening
                        </button>
                        <button
                          id={`btn-history-${patient.patient_id}`}
                          onClick={() => onSelectPatient(patient)}
                          className="btn btn-secondary"
                          style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                        >
                          History <ChevronRight size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Add Patient Modal */}
      {showAddModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '520px', padding: '2rem', boxShadow: '0 20px 40px -10px rgba(0,0,0,0.2)' }}>
            <h2 style={{ fontSize: '1.4rem', color: '#0f172a', marginBottom: '1.25rem' }}>Add Patient Record</h2>

            {error && (
              <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', padding: '0.75rem', borderRadius: '8px', fontSize: '0.85rem', marginBottom: '1rem' }}>
                <AlertCircle size={16} style={{ display: 'inline', marginRight: '0.4rem' }} />
                {error}
              </div>
            )}

            <form onSubmit={handleAddPatient}>
              <div className="form-group">
                <label className="form-label">Medical Record Number (MRN)</label>
                <input
                  id="modal-input-mrn"
                  type="text"
                  required
                  className="form-control"
                  placeholder="e.g. MRN-2026-00412"
                  value={mrn}
                  onChange={(e) => setMrn(e.target.value)}
                />
                <span style={{ fontSize: '0.7rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>
                  Example placeholder: MRN-2026-00412
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label">First Name</label>
                  <input
                    id="modal-input-first-name"
                    type="text"
                    required
                    className="form-control"
                    placeholder="e.g. Rajesh"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                  />
                  <span style={{ fontSize: '0.7rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>
                    Example: Rajesh
                  </span>
                </div>
                <div className="form-group">
                  <label className="form-label">Last Name</label>
                  <input
                    id="modal-input-last-name"
                    type="text"
                    required
                    className="form-control"
                    placeholder="e.g. Sharma"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                  />
                  <span style={{ fontSize: '0.7rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>
                    Example: Sharma
                  </span>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                <label className="form-label">Age (18 to 90)</label>
                  <input
                    id="modal-input-age"
                    type="number"
                    min="18"
                    max="90"
                    required
                    className="form-control"
                    placeholder="e.g. 45"
                    style={{ borderColor: (age !== '' && (parseFloat(age) <= 0 || parseFloat(age) > 120)) ? '#dc2626' : undefined }}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                  />
                  <span style={{ fontSize: '0.7rem', color: (age !== '' && (parseFloat(age) <= 0 || parseFloat(age) > 120)) ? '#dc2626' : '#94a3b8', display: 'block', marginTop: '0.25rem' }}>
                    {(age !== '' && parseFloat(age) <= 0) ? 'Flagged: Age cannot be ≤ 0' : 'Example: 45 yrs'}
                  </span>
                </div>
                <div className="form-group">
                  <label className="form-label">Biological Sex</label>
                  <CustomSelect
                    id="modal-input-sex"
                    options={sexOptions}
                    value={sex}
                    onChange={(val) => setSex(val)}
                  />
                  <span style={{ fontSize: '0.7rem', color: '#94a3b8', display: 'block', marginTop: '0.25rem' }}>
                    Example choice: Male
                  </span>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Phone Number (10 Digits)</label>
                <input
                  id="modal-input-phone"
                  type="text"
                  className="form-control"
                  placeholder="e.g. 9876543210"
                  style={{ borderColor: (phone !== '' && !/^\d{10}$/.test(phone.trim().replace(/[\s()+-]/g, ''))) ? '#dc2626' : undefined }}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
                <span style={{ fontSize: '0.7rem', color: (phone !== '' && !/^\d{10}$/.test(phone.trim().replace(/[\s()+-]/g, ''))) ? '#dc2626' : '#94a3b8', display: 'block', marginTop: '0.25rem' }}>
                  {(phone !== '' && !/^\d{10}$/.test(phone.trim().replace(/[\s()+-]/g, ''))) ? 'Flagged: Must be a 10-digit number' : 'Example: 9876543210'}
                </span>
              </div>

              {/* Consent Capture */}
              <div style={{ background: 'var(--kogn-mist)', border: '1px solid var(--kogn-border)', padding: '0.85rem', borderRadius: '8px', marginBottom: '1.5rem' }}>
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem', cursor: 'pointer' }}>
                  <input
                    id="modal-checkbox-consent"
                    type="checkbox"
                    checked={consentGiven}
                    onChange={(e) => setConsentGiven(e.target.checked)}
                    style={{ marginTop: '0.2rem', accentColor: 'var(--kogn-teal)' }}
                  />
                  <span style={{ fontSize: '0.75rem', color: 'var(--kogn-teal-hover)', lineHeight: 1.4 }}>
                    <strong>Patient Consent Captured:</strong> Patient has been informed and consented to clinical screening data collection.
                  </span>
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  id="btn-cancel-modal"
                  onClick={() => setShowAddModal(false)}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  id="btn-save-patient"
                  className="btn btn-primary"
                >
                  Save Patient Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
