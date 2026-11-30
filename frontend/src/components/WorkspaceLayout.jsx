import { Activity, ArrowLeft, ClipboardPlus, History, Info, LayoutDashboard, LogOut, Search, ShieldCheck, Users } from 'lucide-react';
import Brand from './Brand';
import '../pages/DashboardPage.css';
import './WorkspaceLayout.css';

const navigation = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'roster', label: 'Patients', icon: Users },
  { id: 'new-assessment', label: 'New screening', icon: ClipboardPlus },
  { id: 'history', label: 'Patient history', icon: History },
  { id: 'about', label: 'Research', icon: Info },
];

const titles = {
  dashboard: 'Dashboard',
  roster: 'Patients',
  'new-assessment': 'New screening',
  history: 'Patient history',
  results: 'Assessment result',
  about: 'Research',
};

export default function WorkspaceLayout({ activeTab, clinicName, onNavigate, onLogout, onBack, search, onSearchChange, children }) {
  return <div className="clinic-dashboard workspace-shell">
    <aside className="clinic-dashboard__sidebar" aria-label="Workspace navigation">
      <Brand className="clinic-dashboard__brand" onClick={() => onNavigate('home')} />
      <button className="clinic-dashboard__mobile-signout" onClick={onLogout} aria-label="Sign out"><LogOut size={18} /></button>
      <div className="clinic-dashboard__nav-label">WORKSPACE</div>
      <nav className="clinic-dashboard__nav" aria-label="Workspace sections">
        {navigation.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id || (activeTab === 'results' && id === 'new-assessment');
          return <button key={id} className={`clinic-dashboard__nav-item${active ? ' is-active' : ''}`} onClick={() => onNavigate(id)} aria-current={active ? 'page' : undefined}><Icon size={18} />{label}</button>;
        })}
      </nav>
      <div className="clinic-dashboard__sidebar-bottom"><div className="clinic-dashboard__secure"><ShieldCheck size={16} /> Clinic workspace</div><button className="clinic-dashboard__signout" onClick={onLogout}><LogOut size={17} /> Sign out</button></div>
    </aside>
    <div className="clinic-dashboard__main">
      <header className="clinic-dashboard__topbar workspace-topbar">
        <div className="workspace-topbar__left">
          <button className="workspace-back" type="button" onClick={onBack} aria-label="Go back"><ArrowLeft size={18} /><span>Back</span></button>
          {onSearchChange ? <label className="clinic-dashboard__search"><Search size={18} aria-hidden="true" /><span className="sr-only">Search patients by name or MRN</span><input value={search} onChange={event => onSearchChange(event.target.value)} placeholder="Search patients or MRN" /></label> : <span className="workspace-breadcrumb">{titles[activeTab] || 'Workspace'}</span>}
        </div>
        <div className="clinic-dashboard__identity"><span className="clinic-dashboard__avatar"><Activity size={19} /></span><span><strong>{clinicName || 'Clinic'}</strong><small>Clinical team</small></span></div>
      </header>
      {children}
    </div>
  </div>;
}
