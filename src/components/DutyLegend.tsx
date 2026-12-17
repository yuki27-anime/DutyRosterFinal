import React from 'react';
import { DUTY_DEFINITIONS, DUTY_MAP, DutyCode } from '../types/roster';

interface DutyBadgeProps {
  code?: DutyCode | null;
  size?: 'xs' | 'sm' | 'md';
}

export const DutyBadge: React.FC<DutyBadgeProps> = ({ code, size = 'sm' }) => {
  if (!code) {
    return (
      <span className="font-mono-tabular text-xs text-neutral-400 select-none">—</span>
    );
  }
  const def = DUTY_MAP[code];
  const sizeClass =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[11px] min-w-[28px]'
      : size === 'md'
      ? 'px-2.5 py-1 text-xs min-w-[40px]'
      : 'px-2 py-0.5 text-xs min-w-[34px]';

  return (
    <span
      className={`inline-flex items-center justify-center rounded border font-mono-tabular font-semibold leading-none tracking-tight ${sizeClass}`}
      style={{
        backgroundColor: def.bgHex,
        color: def.textHex,
        borderColor: def.borderHex,
      }}
      title={def.label}
    >
      {def.code}
    </span>
  );
};

interface DutyLegendProps {
  compact?: boolean;
}

export const DutyLegend: React.FC<DutyLegendProps> = ({ compact = false }) => {
  return (
    <div
      className={`rounded-xl border border-[#E5E5E5] bg-white ${
        compact ? 'p-3' : 'p-4'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <h3 className="text-xs font-semibold text-black tracking-tight">
          Duty Assignment Code Legend
        </h3>
        <span className="text-xs text-neutral-500">
          8 standard codes · Sunday Off is a subset of Total O
        </span>
      </div>
      <div
        className={
          compact
            ? 'flex flex-wrap gap-2'
            : 'grid grid-cols-2 sm:grid-cols-4 gap-2.5'
        }
      >
        {DUTY_DEFINITIONS.map((def) => (
          <div
            key={def.code}
            className="flex items-center gap-2 rounded-lg border border-[#E5E5E5] bg-[#F7F7F7] px-2.5 py-1.5"
          >
            <DutyBadge code={def.code} size="xs" />
            <span className="text-xs text-neutral-800 truncate">{def.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
