import { useEffect, useRef, useState } from 'react';
import Brand from '../components/Brand';
import HelixScene from '../components/HelixScene';
import content from '../content/home.json';
import helixPoster from '../assets/kogn-helix-light.png';
import '../styles/home.css';

const sectionLinks = [
  { id: 'overview', label: 'Overview' },
  { id: 'clinical-use', label: 'Clinical use' },
  { id: 'how-it-works', label: 'Workflow' },
  { id: 'clinic-access', label: 'Clinic access' },
];

export default function HomePage({ onNavigateAuth, onOpenWorkspace }) {
  const [email, setEmail] = useState('');
  const [activeSection, setActiveSection] = useState('overview');
  const scenesRef = useRef(null);

  useEffect(() => {
    const scenes = scenesRef.current;
    if (!scenes) return;
    const sections = [...scenes.querySelectorAll('.kogn-scene')];
    const update = () => {
      const marker = window.innerHeight * .48;
      const current = [...sections].reverse().find(section => section.getBoundingClientRect().top <= marker);
      setActiveSection(current?.id || 'overview');
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  useEffect(() => {
    const scenes = scenesRef.current;
    if (!scenes || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const sections = [...scenes.querySelectorAll('.kogn-scene')];
    sections[0]?.classList.add('is-visible');
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: .15, rootMargin: '0px 0px -8% 0px' });
    sections.slice(1).forEach(section => observer.observe(section));
    scenes.classList.add('kogn-motion-ready');
    return () => {
      observer.disconnect();
      scenes.classList.remove('kogn-motion-ready');
    };
  }, []);

  const workspaceAction = onOpenWorkspace || (() => onNavigateAuth('login'));

  return (
    <div className="kogn-home">
      <div className="kogn-stage" style={{ '--poster': `url(${helixPoster})` }} aria-hidden="true">
        <HelixScene sectionsRef={scenesRef} />
      </div>
      <header className="kogn-header">
        <div className="kogn-container kogn-header-inner">
          <Brand className="kogn-brand" href="#overview" />
          <nav aria-label="Primary navigation" className="kogn-nav">
            {content.nav.links.map(({ href, label }) => <a key={href} href={href}>{label}</a>)}
          </nav>
          <button className="kogn-primary kogn-nav-action" onClick={workspaceAction}>
            {onOpenWorkspace ? 'Open workspace' : 'Clinic sign in'}
          </button>
        </div>
      </header>

      <nav className="kogn-progress" aria-label="Homepage sections">
        {sectionLinks.map(({ id, label }) => (
          <a key={id} href={`#${id}`} className={activeSection === id ? 'is-active' : ''} aria-label={label} aria-current={activeSection === id ? 'location' : undefined} />
        ))}
      </nav>

      <main className="kogn-scenes" ref={scenesRef}>
        <section className="kogn-scene kogn-scene--opening" id="overview" aria-labelledby="kogn-title">
          <div className="kogn-container kogn-scene-copy">
            <p className="kogn-eyebrow">For clinical teams</p>
            <h1 id="kogn-title"><span>Cardiometabolic</span><span>risk</span><span>screening.</span></h1>
            <p className="kogn-lede">KoGN brings routine lab results and clinical measurements into one explainable cardiometabolic risk profile.</p>
            <a className="kogn-text-link" href="#clinical-use">Explore clinical use</a>
          </div>
        </section>

        <section className="kogn-scene kogn-scene--clinical" id="clinical-use" aria-labelledby="clinical-title">
          <div className="kogn-container kogn-scene-copy">
            <p className="kogn-eyebrow">Clinical use</p>
            <h2 id="clinical-title">What shapes a patient’s risk?</h2>
            <p className="kogn-lede">Built for clinical teams, KoGN combines patient measurements with values entered from lab reports to support a consistent screening review.</p>
            <div className="kogn-project-note">
              <p>The assessment shows an estimated risk, the main contributing factors, and a predicted polygenic risk score.</p>
              <p>Predicted PRS is inferred from clinical traits. It is not a DNA test or a diagnosis.</p>
            </div>
            <div className="kogn-inputs"><strong>Six core inputs</strong><span>Age · sex · BMI · waist circumference · systolic and diastolic blood pressure</span></div>
            <a className="kogn-text-link" href="#how-it-works">See the workflow</a>
          </div>
        </section>

        <section className="kogn-scene kogn-scene--workflow" id="how-it-works" aria-labelledby="workflow-title">
          <div className="kogn-container">
            <p className="kogn-eyebrow">Workflow</p>
            <h2 id="workflow-title">From routine data to a clear risk profile.</h2>
            <p className="kogn-workflow-intro">One place to capture information, review the screening result, and return to earlier assessments.</p>
            <div className="kogn-panels">
              {content.features.map(({ label, title, text }) => (
                <article key={label}>
                  <p className="kogn-eyebrow">{label}</p>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
            <p className="kogn-workflow-foot">A saved assessment can be revisited with the patient’s history and downloaded as a PDF for clinical review.</p>
          </div>
        </section>

        <section className="kogn-scene kogn-scene--access" id="clinic-access" aria-labelledby="access-title">
          <div className="kogn-container">
            <div className="kogn-access-inner">
              <div>
                <p className="kogn-eyebrow">Clinic access</p>
                <h2 id="access-title">{onOpenWorkspace ? 'Return to your clinic workspace.' : 'Start screening with your clinic.'}</h2>
              </div>
              {onOpenWorkspace ? <button className="kogn-primary" onClick={workspaceAction}>Open workspace</button> : (
                <form className="kogn-access-form" onSubmit={event => { event.preventDefault(); onNavigateAuth('register', email.trim()); }}>
                  <input type="email" aria-label="Clinic email address" placeholder="Clinic email address" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} />
                  <button className="kogn-primary" type="submit">Register clinic</button>
                </form>
              )}
            </div>
            <div className="kogn-about">
              <div><strong>Purpose</strong><p>Support consistent cardiometabolic screening with routine clinical data.</p></div>
              <div><strong>Interpretation</strong><p>Review the estimate and its contributing factors with a qualified clinician.</p></div>
              <div><strong>Scope</strong><p>KoGN supports screening decisions; it does not make a diagnosis or replace genomic testing.</p></div>
            </div>
            <footer className="kogn-footer">
              <div><Brand href="#overview" /></div>
              <p>For professional screening use.<br />Clinical diagnosis requires a qualified healthcare professional.</p>
              <small>© 2026 KoGN</small>
            </footer>
          </div>
        </section>
      </main>
    </div>
  );
}
