import React, { useEffect, useMemo, useState } from 'react';
import { Activity, ArrowRight, ChevronRight, CircleAlert, ClipboardPlus, Dna, FileClock, ShieldCheck, Users } from 'lucide-react';
import api from '../services/api';
import WorkspaceLayout from '../components/WorkspaceLayout';
import './DashboardPage.css';

const BANDS = ['Very Low', 'Low', 'Medium', 'High', 'Very High'];

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function Metric({ label, value, foot, icon: Icon, tone }) {
  return <div className="clinic-dashboard__metric"><span className={`clinic-dashboard__metric-icon tone-${tone}`}><Icon size={21} /></span><span className="clinic-dashboard__metric-label">{label}</span><strong>{value}</strong><small>{foot}</small></div>;
}

export default function DashboardPage({ clinicName, onNavigate, onSelectPatient, onStartAssessment, onSelectAssessment, onLogout, onBack }) {
  const [summary, setSummary] = useState(null);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [openingAssessment, setOpeningAssessment] = useState(null);
  const [search, setSearch] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [summaryResponse, patientsResponse] = await Promise.all([api.get('/dashboard/summary'), api.get('/patients')]);
        if (active) {
          setSummary(summaryResponse.data);
          setPatients(patientsResponse.data);
        }
      } catch (err) {
        if (active) setError(err.response?.data?.detail || 'Dashboard data could not be loaded. Please try again.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [refreshKey]);

  const sortedPatients = useMemo(() => [...patients].sort((a, b) => {
    const priority = (patient) => patient.is_flagged ? 0 : patient.last_risk_status ? 2 : 1;
    return priority(a) - priority(b) || String(b.last_assessment_date || b.created_at || '').localeCompare(String(a.last_assessment_date || a.created_at || ''));
  }), [patients]);
  const visiblePatients = useMemo(() => {
    const query = search.trim().toLowerCase();
    return sortedPatients.filter((patient) => !query || `${patient.first_name} ${patient.last_name} ${patient.mrn}`.toLowerCase().includes(query)).slice(0, 6);
  }, [sortedPatients, search]);
  const screened = patients.filter((patient) => Boolean(patient.last_risk_status)).length;
  const pending = Math.max(patients.length - screened, 0);
  const coverage = patients.length ? Math.round((screened / patients.length) * 100) : 0;
  const totalAssessments = summary?.total_assessments ?? 0;
  const prsDistribution = summary?.prs_distribution || {};
  const maxPrs = Math.max(1, ...BANDS.map((band) => prsDistribution[band] || 0));
  const patientById = useMemo(() => new Map(patients.map((patient) => [patient.patient_id, patient])), [patients]);

  async function openAssessment(assessment) {
    if (!assessment.patient_id) return;
    setActionError('');
    setOpeningAssessment(assessment.assessment_id);
    try {
      const response = await api.get(`/patients/${encodeURIComponent(assessment.patient_id)}/assessments`);
      const fullAssessment = response.data.find((item) => item.assessment_id === assessment.assessment_id);
      if (!fullAssessment) throw new Error('Assessment not found');
      onSelectAssessment(fullAssessment);
    } catch {
      setActionError('Could not open this assessment. Please try again from patient history.');
    } finally {
      setOpeningAssessment(null);
    }
  }

  return <WorkspaceLayout activeTab="dashboard" clinicName={clinicName || summary?.clinic_name} onNavigate={onNavigate} onLogout={onLogout} onBack={onBack} search={search} onSearchChange={setSearch}>
      <div className="clinic-dashboard__content">
        <div className="clinic-dashboard__heading"><div><div className="clinic-dashboard__eyebrow">CLINIC OVERVIEW</div><h1>Dashboard</h1><p>Cardiometabolic screening at a glance.</p></div><button className="clinic-dashboard__primary" onClick={() => onNavigate('roster')} aria-label="Start a new screening" title="Start a new screening"><ClipboardPlus size={17} /> New screening</button></div>
        {loading ? <div className="clinic-dashboard__state" role="status">Loading clinic dashboard…</div> : error ? <div className="clinic-dashboard__state" role="alert"><CircleAlert size={22} /><span>{error}</span><button onClick={() => setRefreshKey((key) => key + 1)}>Try again</button></div> : <>
          <div className="clinic-dashboard__metrics">
            <Metric label="Patients" value={summary?.total_patients ?? patients.length} foot="Clinic roster" icon={Users} tone="teal" />
            <Metric label="Screened" value={screened} foot={`${coverage}% of roster`} icon={ShieldCheck} tone="blue" />
            <Metric label="Elevated risk" value={summary?.flagged_patients ?? 0} foot="Latest patient result" icon={CircleAlert} tone="amber" />
            <Metric label="Assessments" value={totalAssessments} foot="All screenings" icon={FileClock} tone="mint" />
          </div>
          <div className="clinic-dashboard__insights">
            <section className="clinic-dashboard__card clinic-dashboard__prs" aria-labelledby="prs-title"><div className="clinic-dashboard__section-head"><div><h2 id="prs-title">Predicted PRS distribution</h2><p>Assessment counts by predicted band</p></div><span className="clinic-dashboard__count">{totalAssessments} total</span></div>
              <div className="clinic-dashboard__bars" role="img" aria-label={`Predicted PRS bands: ${BANDS.map((band) => `${band} ${prsDistribution[band] || 0}`).join(', ')}`}>{BANDS.map((band, index) => <div className="clinic-dashboard__bar-item" key={band}><strong>{prsDistribution[band] || 0}</strong><div className="clinic-dashboard__bar-track"><div className={`clinic-dashboard__bar-fill band-${index}`} style={{ height: `${totalAssessments ? ((prsDistribution[band] || 0) / maxPrs) * 100 : 0}%` }} /></div><span>{band}</span></div>)}</div>
              <div className="clinic-dashboard__chart-note"><Dna size={15} /> Predicted PRS is inferred from clinical traits.</div></section>
            <section className="clinic-dashboard__card clinic-dashboard__coverage" aria-labelledby="coverage-title"><div className="clinic-dashboard__section-head"><div><h2 id="coverage-title">Screening coverage</h2><p>Patients with a recorded result</p></div></div><div className="clinic-dashboard__coverage-body"><div className="clinic-dashboard__donut" style={{ '--coverage': `${coverage}%` }} role="img" aria-label={`${coverage}% of patients screened`}><div><strong>{coverage}%</strong><span>screened</span></div></div><div className="clinic-dashboard__coverage-legend"><span><i className="is-screened" />Screened <strong>{screened}</strong></span><span><i className="is-pending" />Awaiting screening <strong>{pending}</strong></span></div></div><button className="clinic-dashboard__text-action" onClick={() => onNavigate('roster')}>Open patient roster <ArrowRight size={16} /></button></section>
          </div>
          <div className="clinic-dashboard__lower">
            <section className="clinic-dashboard__card clinic-dashboard__patients" aria-labelledby="patients-title"><div className="clinic-dashboard__section-head"><div><h2 id="patients-title">Patient queue</h2><p>Elevated risk and unscreened patients first</p></div><button className="clinic-dashboard__text-action" onClick={() => onNavigate('roster')}>View all <ArrowRight size={16} /></button></div>{visiblePatients.length ? <div className="clinic-dashboard__table-wrap"><table><thead><tr><th>Patient</th><th>MRN</th><th>Latest risk</th><th>Last screened</th><th><span className="sr-only">Action</span></th></tr></thead><tbody>{visiblePatients.map((patient) => <tr key={patient.patient_id}><td><button className="clinic-dashboard__patient-link" onClick={() => onSelectPatient(patient)}>{patient.first_name} {patient.last_name}</button></td><td>{patient.mrn}</td><td><span className={`clinic-dashboard__risk ${patient.is_flagged ? 'is-elevated' : patient.last_risk_status ? 'is-standard' : 'is-pending'}`}><i />{patient.last_risk_status ? patient.is_flagged ? 'Elevated' : 'Standard' : 'Not screened'}</span></td><td>{formatDate(patient.last_assessment_date)}</td><td><button className="clinic-dashboard__row-action" onClick={() => patient.last_risk_status ? onSelectPatient(patient) : onStartAssessment(patient)} aria-label={`${patient.last_risk_status ? 'View history for' : 'Screen'} ${patient.first_name} ${patient.last_name}`}><ChevronRight size={17} /></button></td></tr>)}</tbody></table></div> : <div className="clinic-dashboard__empty">{search ? 'No patients match your search.' : 'No patients yet. Add your first patient in the roster.'}</div>}</section>
            <section className="clinic-dashboard__card clinic-dashboard__recent" aria-labelledby="recent-title"><div className="clinic-dashboard__section-head"><div><h2 id="recent-title">Recent screenings</h2><p>Latest assessment activity</p></div></div>{actionError && <p className="clinic-dashboard__action-error" role="alert">{actionError}</p>}{summary?.recent_assessments?.length ? <div className="clinic-dashboard__activity-list">{summary.recent_assessments.map((assessment) => { const patient = patientById.get(assessment.patient_id); return <div className="clinic-dashboard__activity" key={assessment.assessment_id}><span className={`clinic-dashboard__activity-icon ${assessment.binary_prediction === 1 ? 'is-elevated' : ''}`}><Activity size={17} /></span><span className="clinic-dashboard__activity-copy"><strong>{patient ? `${patient.first_name} ${patient.last_name}` : 'Anonymous assessment'}</strong><small>{formatDate(assessment.timestamp)} · {assessment.prs_band || '—'} PRS</small></span><span className="clinic-dashboard__activity-risk">{Number.isFinite(Number(assessment.probability)) ? `${Math.round(Number(assessment.probability) * 100)}%` : '—'}</span>{patient && <button className="clinic-dashboard__row-action" onClick={() => openAssessment(assessment)} disabled={openingAssessment === assessment.assessment_id} aria-label={`Open assessment for ${patient.first_name} ${patient.last_name}`}><ChevronRight size={17} /></button>}</div>; })}</div> : <div className="clinic-dashboard__empty">No screenings recorded yet.</div>}</section>
          </div>
        </>}
      </div>
  </WorkspaceLayout>;
}
