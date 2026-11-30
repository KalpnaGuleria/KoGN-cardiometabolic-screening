import React from 'react';
import { AlertTriangle } from 'lucide-react';

export default function DisclaimerBanner() {
  return (
    <div className="app-disclaimer-banner" role="alert" id="app-disclaimer">
      <AlertTriangle className="w-4 h-4 text-cyan-400 shrink-0" size={18} />
      <span>
        <strong>CLINICAL DISCLAIMER:</strong> This is a clinical screening tool and is not intended to provide a medical diagnosis.
      </span>
    </div>
  );
}
