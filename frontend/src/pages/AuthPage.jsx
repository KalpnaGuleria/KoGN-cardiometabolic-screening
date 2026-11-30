import React, { useState } from 'react';
import { BadgeCheck, Building2, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import Brand from '../components/Brand';
import api, { setAuthToken } from '../services/api';
import helix from '../assets/kogn-helix-light.png';
import './AuthPage.css';

function authErrorMessage(err) {
  const detail = err.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) return detail.map((item) => item.msg || String(item)).join(' ');
  return err.response
    ? 'Authentication failed. Check your details and try again.'
    : 'Cannot reach the clinic server. Please try again in a moment.';
}

let demoAccount = null;

export default function AuthPage({ onLoginSuccess, mode, onModeChange, initialEmail, notice, onGoHome, onBack }) {
  const isRegister = mode === 'register';
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState('');
  const [email, setEmail] = useState(initialEmail || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [clinicName, setClinicName] = useState('');
  const [licenseId, setLicenseId] = useState('');

  const changeMode = (nextMode) => {
    onModeChange(nextMode);
    setError('');
    setPassword('');
    setShowPassword(false);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (isRegister && !clinicName.trim()) {
      setError('Enter your clinic or practice name.');
      return;
    }
    if (isRegister && password.length < 6) {
      setError('Password must contain at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      const response = isRegister
        ? await api.post('/auth/register', { clinic_name: clinicName.trim(), email: email.trim(), password, license_id: licenseId.trim() })
        : await api.post('/auth/login', { email: email.trim(), password });
      onLoginSuccess(response.data);
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setDemoLoading(true);
    setError('');
    try {
      let response;
      if (demoAccount) {
        try {
          response = await api.post('/auth/login', demoAccount);
        } catch {
          demoAccount = null;
        }
      }
      if (!response) {
        const id = crypto.randomUUID().replaceAll('-', '').slice(0, 16);
        demoAccount = { email: `demo-${id}@example.com`, password: crypto.randomUUID() + crypto.randomUUID() };
        response = await api.post('/auth/register', { clinic_name: 'KoGN Demo Clinic', ...demoAccount });
        setAuthToken(response.data.access_token);
        await Promise.allSettled([
          api.post('/patients', { mrn: 'DEMO-001', first_name: 'Demo', last_name: 'Patient One', age: 48, sex: 'Female', consent_given: true }),
          api.post('/patients', { mrn: 'DEMO-002', first_name: 'Demo', last_name: 'Patient Two', age: 57, sex: 'Male', consent_given: true }),
        ]);
      }
      onLoginSuccess(response.data);
    } catch (err) {
      demoAccount = null;
      setAuthToken(null);
      setError(authErrorMessage(err));
    } finally {
      setDemoLoading(false);
    }
  };

  return <div className="auth-page">
    <aside className="auth-story" aria-label="About KoGN">
      <Brand onClick={onGoHome} />
      <div className="auth-story__content">
        <span className="auth-eyebrow">FOR CLINICAL TEAMS</span>
        <h2>Clinical screening, clearly presented.</h2>
        <p>Bring routine measurements into one cardiometabolic risk profile, then review the factors behind the result.</p>
        <div className="auth-story__points">
          <span><BadgeCheck size={19} /> Patient screening</span>
          <span><BadgeCheck size={19} /> Explainable results</span>
          <span><BadgeCheck size={19} /> Assessment history</span>
        </div>
      </div>
      <img className="auth-story__helix" src={helix} alt="" aria-hidden="true" />
      <small>KoGN · Knowledge of Genome-based Nurturing</small>
    </aside>

    <main className="auth-main">
      <div className="auth-main__top"><span>Clinic access</span><button type="button" onClick={onBack}>← Back</button></div>
      <div className="auth-card">
        <div className="auth-card__intro"><span className="auth-eyebrow">SECURE WORKSPACE</span><h1>{isRegister ? 'Create your clinic account.' : 'Welcome back.'}</h1><p>{isRegister ? 'Set up access for your clinical team.' : 'Sign in to your KoGN workspace.'}</p></div>
        <div className="auth-tabs" role="tablist" aria-label="Clinic access mode">
          <button type="button" role="tab" aria-selected={!isRegister} id="tab-login" onClick={() => changeMode('login')}>Sign in</button>
          <button type="button" role="tab" aria-selected={isRegister} id="tab-register" onClick={() => changeMode('register')}>Create account</button>
        </div>
        {(error || notice) && <div className="auth-error" role="alert">{error || notice}</div>}
        <form onSubmit={handleSubmit} className="auth-form">
          {isRegister && <>
            <div className="auth-field"><label htmlFor="input-clinic-name">Clinic or practice name</label><div className="auth-input"><Building2 size={19} aria-hidden="true" /><input id="input-clinic-name" type="text" autoComplete="organization" required placeholder="Your clinic name" value={clinicName} onChange={(event) => setClinicName(event.target.value)} /></div></div>
            <div className="auth-field"><label htmlFor="input-license-id">Clinical license ID <span>Optional</span></label><div className="auth-input"><ShieldCheck size={19} aria-hidden="true" /><input id="input-license-id" type="text" placeholder="License or registration ID" value={licenseId} onChange={(event) => setLicenseId(event.target.value)} /></div></div>
          </>}
          <div className="auth-field"><label htmlFor="input-email">Clinic email</label><div className="auth-input"><Mail size={19} aria-hidden="true" /><input id="input-email" type="email" autoComplete="email" required placeholder="name@clinic.org" value={email} onChange={(event) => setEmail(event.target.value)} /></div></div>
          <div className="auth-field"><label htmlFor="input-password">Password</label><div className="auth-input"><LockKeyhole size={19} aria-hidden="true" /><input id="input-password" type={showPassword ? 'text' : 'password'} autoComplete={isRegister ? 'new-password' : 'current-password'} required minLength={isRegister ? 6 : undefined} placeholder="Enter your password" value={password} onChange={(event) => setPassword(event.target.value)} /><button type="button" className="auth-password-toggle" onClick={() => setShowPassword((shown) => !shown)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={19} /> : <Eye size={19} />}</button></div>{isRegister && <small>Use at least 6 characters.</small>}</div>
          <button id="btn-auth-submit" className="auth-submit" type="submit" disabled={loading}>{loading ? 'Please wait…' : isRegister ? 'Create clinic account' : 'Sign in'}</button>
        </form>
        {!isRegister && <div className="auth-demo"><div className="auth-demo__divider"><span>or</span></div><button className="auth-demo__button" type="button" onClick={handleDemoLogin} disabled={loading || demoLoading}>{demoLoading ? 'Preparing demo workspace…' : 'Sign in as a test user'}</button><p>Explore with fictional patient records.</p></div>}
        <p className="auth-switch">{isRegister ? 'Already have an account?' : 'New to KoGN?'} <button type="button" onClick={() => changeMode(isRegister ? 'login' : 'register')}>{isRegister ? 'Sign in' : 'Create an account'}</button></p>
        <p className="auth-disclaimer">For professional screening use. KoGN does not provide a medical diagnosis.</p>
      </div>
    </main>
  </div>;
}
