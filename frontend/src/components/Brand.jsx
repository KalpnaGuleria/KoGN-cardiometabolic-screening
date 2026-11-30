import React from 'react';
import './Brand.css';

export default function Brand({ onClick, href, className = '' }) {
  const body = <>
    <img className="brand-lockup__mark" src="/kogn-mark.svg" alt="" />
    <span className="brand-lockup__copy"><strong>KoGN</strong><small>Knowledge of Genome Based Nurturing</small></span>
  </>;

  if (onClick) return <button type="button" className={`brand-lockup ${className}`} onClick={onClick} aria-label="KoGN home">{body}</button>;
  return <a className={`brand-lockup ${className}`} href={href || '#overview'} aria-label="KoGN home">{body}</a>;
}
