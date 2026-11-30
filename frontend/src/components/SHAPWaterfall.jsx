import React from 'react';

export default function SHAPWaterfall({ topDrivers }) {
  if (!topDrivers || topDrivers.length === 0) {
    return <div style={{ color: '#64748b', fontSize: '0.85rem' }}>SHAP explanation unavailable.</div>;
  }

  // Find max absolute SHAP value for scaling bars
  const maxShap = Math.max(...topDrivers.map((d) => Math.abs(d.shap_value)), 0.01);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        <span>Feature & Measured Value</span>
        <span>SHAP Impact (Log-Odds Contribution)</span>
      </div>

      {topDrivers.map((driver, idx) => {
        const isIncrease = driver.impact === 'increases_risk' || driver.shap_value > 0;
        const widthPct = Math.min(Math.abs(driver.shap_value) / maxShap * 100, 100);
        const barColor = isIncrease ? '#dc2626' : '#16a34a';

        return (
          <div key={idx} style={{ background: '#f8fafc', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
              <div>
                <span style={{ fontWeight: 700, fontSize: '0.9rem', color: '#0f172a' }}>{driver.feature_label}</span>
                <span style={{ fontSize: '0.8rem', color: '#64748b', marginLeft: '0.5rem', fontWeight: 500 }}>
                  ({driver.patient_value})
                </span>
              </div>
              <div style={{ fontWeight: 800, fontSize: '0.85rem', color: barColor }}>
                {isIncrease ? `+${driver.shap_value.toFixed(4)}` : driver.shap_value.toFixed(4)}
              </div>
            </div>

            {/* Visual Bar */}
            <div style={{ height: '8px', background: '#e2e8f0', borderRadius: '4px', overflow: 'hidden', display: 'flex', alignItems: 'center' }}>
              <div
                style={{
                  height: '100%',
                  width: `${widthPct}%`,
                  background: isIncrease
                    ? 'linear-gradient(90deg, #dc2626, #ef4444)'
                    : 'linear-gradient(90deg, #16a34a, #22c55e)',
                  borderRadius: '4px',
                  transition: 'width 0.5s ease-out'
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
