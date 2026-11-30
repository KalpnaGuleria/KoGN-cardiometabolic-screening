import { useEffect, useState } from 'react';
import DisclaimerBanner from './components/DisclaimerBanner';
import WorkspaceLayout from './components/WorkspaceLayout';
import HomePage from './pages/HomePage';
import AuthPage from './pages/AuthPage';
import PatientRosterPage from './pages/PatientRosterPage';
import NewAssessmentPage from './pages/NewAssessmentPage';
import PredictionResultsPage from './pages/PredictionResultsPage';
import PatientHistoryPage from './pages/PatientHistoryPage';
import DashboardPage from './pages/DashboardPage';
import AboutPage from './pages/AboutPage';
import { setAuthToken } from './services/api';
import './AppShell.css';

const protectedViews = new Set(['dashboard', 'roster', 'new-assessment', 'results', 'history', 'about']);
const getRoute = () => {
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view');
  return {
    view: view === 'auth' ? 'auth' : protectedViews.has(view) ? view : 'home',
    mode: params.get('mode') === 'register' ? 'register' : 'login',
  };
};
const routeUrl = (view, mode) => {
  const url = new URL(window.location.href);
  url.searchParams.delete('view');
  url.searchParams.delete('mode');
  url.hash = '';
  if (view !== 'home') url.searchParams.set('view', view);
  if (view === 'auth' && mode === 'register') url.searchParams.set('mode', 'register');
  return url.pathname + url.search + url.hash;
};
const startupRoute = getRoute();

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authEmail, setAuthEmail] = useState('');
  const [authMode, setAuthMode] = useState(startupRoute.mode);
  const [clinicName, setClinicName] = useState('');
  const [activeTab, setActiveTab] = useState(startupRoute.view === 'auth' ? 'auth' : 'home');
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [activeAssessment, setActiveAssessment] = useState(null);
  const [authNotice, setAuthNotice] = useState('');

  useEffect(() => {
    if (!window.history.state?.kognView) {
      const view = startupRoute.view === 'auth' ? 'auth' : 'home';
      window.history.replaceState({ kognView: view, kognMode: startupRoute.mode, kognDepth: 0 }, '', view === 'home' && startupRoute.view !== 'home' ? routeUrl('home') : window.location.href);
    }
  }, []);

  useEffect(() => {
    const handleSessionExpired = () => {
      setIsAuthenticated(false);
      setClinicName('');
      setSelectedPatient(null);
      setActiveAssessment(null);
      setAuthMode('login');
      setAuthNotice('Your clinic session has ended. Sign in again.');
      window.history.replaceState({ kognView: 'auth', kognMode: 'login', kognDepth: 0 }, '', routeUrl('auth', 'login'));
      setActiveTab('auth');
    };
    window.addEventListener('kogn:session-expired', handleSessionExpired);
    return () => window.removeEventListener('kogn:session-expired', handleSessionExpired);
  }, []);

  useEffect(() => {
    const restore = () => {
      const route = getRoute();
      let view = window.history.state?.kognView || route.view;
      // Home is the end of an in-app journey, even if older workspace entries remain
      // in the browser's history after several visits.
      if (activeTab === 'home' && window.history.state?.kognView && view !== 'home') {
        view = 'home';
        window.history.replaceState({ kognView: 'home', kognDepth: 0 }, '', routeUrl('home'));
      }
      if (protectedViews.has(view) && !isAuthenticated) {
        view = 'home';
        window.history.replaceState({ kognView: 'home', kognDepth: 0 }, '', routeUrl('home'));
      }
      if (view === 'results' && !activeAssessment) view = 'dashboard';
      if (view === 'history' && !selectedPatient) view = 'roster';
      if (view === 'home') window.history.replaceState({ kognView: 'home', kognDepth: 0 }, '', routeUrl('home'));
      setActiveTab(view);
      setAuthMode(window.history.state?.kognMode || route.mode);
      if (view !== 'home') window.scrollTo(0, 0);
      else if (window.location.hash) window.requestAnimationFrame(() => document.querySelector(window.location.hash)?.scrollIntoView());
    };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [activeTab, isAuthenticated, selectedPatient, activeAssessment]);

  const navigate = (view, { mode = authMode, email, replace = false } = {}) => {
    if (view === 'home') replace = true;
    const depth = view === 'home' ? 0 : (window.history.state?.kognDepth || 0) + (replace ? 0 : 1);
    const state = { kognView: view, kognMode: mode, kognDepth: depth };
    window.history[replace ? 'replaceState' : 'pushState'](state, '', routeUrl(view, mode));
    if (email !== undefined) setAuthEmail(email);
    if (view === 'auth') setAuthMode(mode);
    setActiveTab(view);
    window.scrollTo(0, 0);
  };

  const goBack = () => {
    if ((window.history.state?.kognDepth || 0) > 0) window.history.back();
    else navigate(isAuthenticated ? 'dashboard' : 'home', { replace: true });
  };

  const handleLoginSuccess = (authData) => {
    setAuthNotice('');
    setAuthToken(authData.access_token);
    setIsAuthenticated(true);
    setClinicName(authData.clinic_name);
    navigate('dashboard', { replace: true });
  };

  const handleLogout = () => {
    setAuthNotice('');
    setAuthToken(null);
    setIsAuthenticated(false);
    setClinicName('');
    setSelectedPatient(null);
    setActiveAssessment(null);
    navigate('home', { replace: true });
  };

  const handleNavigate = (view) => {
    if (view === 'new-assessment') setSelectedPatient(null);
    navigate(view);
  };
  const handleNavigateAuth = (mode = 'login', email = '') => {
    setAuthNotice('');
    navigate('auth', { mode, email });
  };
  const handleStartAssessmentForPatient = (patient) => {
    setSelectedPatient(patient);
    navigate('new-assessment');
  };
  const handleSelectPatientHistory = (patient) => {
    setSelectedPatient(patient);
    navigate('history');
  };
  const handlePredictionComplete = (assessmentData) => {
    setActiveAssessment(assessmentData);
    navigate('results');
  };
  const handleInspectAssessment = (assessmentData) => {
    setActiveAssessment(assessmentData);
    navigate('results');
  };

  const workspaceProps = { activeTab, clinicName, onNavigate: handleNavigate, onLogout: handleLogout, onBack: goBack };
  const workspacePage = activeTab === 'roster'
    ? <PatientRosterPage onSelectPatient={handleSelectPatientHistory} onStartAssessment={handleStartAssessmentForPatient} />
    : activeTab === 'new-assessment'
      ? <NewAssessmentPage selectedPatient={selectedPatient} onPredictionComplete={handlePredictionComplete} />
      : activeTab === 'results'
        ? <PredictionResultsPage assessment={activeAssessment} onBack={goBack} />
        : activeTab === 'history'
          ? <PatientHistoryPage patient={selectedPatient} onSelectAssessment={handleInspectAssessment} />
          : activeTab === 'about' ? <AboutPage /> : null;

  return <div className="app-root">
    {isAuthenticated && protectedViews.has(activeTab) && <DisclaimerBanner />}
    <main className="app-main">
      {activeTab === 'home' && <HomePage onNavigateAuth={handleNavigateAuth} onOpenWorkspace={isAuthenticated ? () => navigate('dashboard') : undefined} />}
      {activeTab === 'auth' && <AuthPage mode={authMode} onModeChange={mode => { setAuthNotice(''); navigate('auth', { mode }); }} initialEmail={authEmail} notice={authNotice} onLoginSuccess={handleLoginSuccess} onGoHome={() => navigate('home')} onBack={goBack} />}
      {isAuthenticated && activeTab === 'dashboard' && <DashboardPage clinicName={clinicName} onNavigate={handleNavigate} onSelectPatient={handleSelectPatientHistory} onStartAssessment={handleStartAssessmentForPatient} onSelectAssessment={handleInspectAssessment} onLogout={handleLogout} onBack={goBack} />}
      {isAuthenticated && workspacePage && <WorkspaceLayout {...workspaceProps}><div className="workspace-page">{workspacePage}</div></WorkspaceLayout>}
    </main>
    {isAuthenticated && protectedViews.has(activeTab) && <footer className="app-workspace-footer">KoGN clinical screening · Results require professional interpretation.</footer>}
  </div>;
}
