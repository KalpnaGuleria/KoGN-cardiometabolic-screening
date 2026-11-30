import React from 'react';
import { Edit3, FileText, Cpu } from 'lucide-react';

export default function ProvenanceBadge({ type }) {
  const t = (type || 'manual').toLowerCase();

  if (t === 'extracted') {
    return (
      <span className="badge" style={{ background: 'var(--kogn-mist)', color: 'var(--kogn-teal-hover)', border: '1px solid var(--kogn-border)' }}>
        <FileText size={12} /> Extracted (PDF/OCR)
      </span>
    );
  } else if (t === 'imputed') {
    return (
      <span className="badge" style={{ background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a' }}>
        <Cpu size={12} /> Imputed (Median)
      </span>
    );
  }

  return (
    <span className="badge" style={{ background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1' }}>
      <Edit3 size={12} /> Manual Entry
    </span>
  );
}
