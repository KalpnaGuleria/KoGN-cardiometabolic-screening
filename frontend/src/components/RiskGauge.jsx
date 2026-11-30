import React from 'react';

export default function RiskGauge({ probability, threshold, binaryPrediction }) {
  const pct = Math.round(probability * 100);
  const threshPct = Math.round(threshold * 100);
  const isHigh = binaryPrediction === 1;

  const strokeDashoffset = 283 - (283 * (pct / 100));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
      <div style={{ position: 'relative', width: '160px', height: '160px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <svg width="160" height="160" viewBox="0 0 100 100" style={{ transform: 'rotate(-90deg)' }}>
          {/* Background circle */}
          <circle
            cx="50"
            cy="50"
            r="45"
            stroke="#e2e8f0"
            strokeWidth="8"
            fill="transparent"
          />
          {/* Probability arc */}
          <circle
            cx="50"
            cy="50"
            r="45"
            stroke={isHigh ? 'url(#roseGradient)' : 'url(#emeraldGradient)'}
            strokeWidth="8"
            strokeDasharray="283"
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="transparent"
            style={{ transition: 'stroke-dashoffset 1s ease-in-out' }}
          />
          <defs>
            <linearGradient id="roseGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#dc2626" />
              <stop offset="100%" stopColor="#b91c1c" />
            </linearGradient>
            <linearGradient id="emeraldGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#16a34a" />
              <stop offset="100%" stopColor="#15803d" />
            </linearGradient>
          </defs>
        </svg>

        {/* Center Percentage Display */}
        <div style={{ position: 'absolute', textAlign: 'center' }}>
          <div style={{ fontSize: '2.25rem', fontFamily: 'Outfit', fontWeight: 800, color: isHigh ? '#dc2626' : '#16a34a', lineHeight: 1 }}>
            {pct}%
          </div>
          <div style={{ fontSize: '0.7rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700, marginTop: '0.2rem' }}>
            Risk Probability
          </div>
        </div>
      </div>

      <div style={{ marginTop: '0.75rem', fontSize: '0.8rem', color: '#475569', background: '#f8fafc', padding: '0.35rem 0.85rem', borderRadius: '9999px', border: '1px solid #cbd5e1' }}>
        Decision Threshold: <strong style={{ color: '#0f172a' }}>{threshPct}%</strong>
      </div>
    </div>
  );
}
