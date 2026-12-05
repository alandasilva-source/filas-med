import React from 'react';
import { LEGAL_PRIORITY_LABELS, RISK_LEVELS } from '../utils/constants';

export default function RiskBadge({ riskLevel, legalPriority = 'NONE', size = 'sm' }) {
  const meta = RISK_LEVELS[riskLevel] || RISK_LEVELS.NON_URGENT;
  const padding = size === 'lg' ? 'px-3 py-1 text-sm' : 'px-2.5 py-0.5 text-xs';

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border font-semibold ${padding} ${meta.badgeClass}`}
      >
        <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
        {meta.label}
      </span>
      {legalPriority && legalPriority !== 'NONE' && (
        <span
          className={`inline-flex items-center rounded-full border border-purple-300 bg-purple-100 font-semibold text-purple-800 ${padding}`}
        >
          Prioridade: {LEGAL_PRIORITY_LABELS[legalPriority] || legalPriority}
        </span>
      )}
    </div>
  );
}
