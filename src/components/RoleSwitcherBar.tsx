import React, { useState } from 'react';

export type RoleSwitcherMode = 'login' | 'User' | 'Admin' | 'Super Admin';

interface Props {
  activeMode: RoleSwitcherMode;
  maxAllowedRole: 'Super Admin' | 'Admin' | 'User' | 'signed-out';
  onSelectMode: (mode: RoleSwitcherMode) => void;
}

const OPTIONS: { id: RoleSwitcherMode; label: string }[] = [
  { id: 'login', label: 'Login Screen' },
  { id: 'User', label: 'User' },
  { id: 'Admin', label: 'Admin' },
  { id: 'Super Admin', label: 'Super Admin' },
];

export const RoleSwitcherBar: React.FC<Props> = ({
  activeMode,
  maxAllowedRole,
  onSelectMode,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  const isDisabledOption = (opt: RoleSwitcherMode): boolean => {
    if (opt === 'login') return false;
    if (maxAllowedRole === 'signed-out' || maxAllowedRole === 'Super Admin') return false;
    if (maxAllowedRole === 'Admin') return opt === 'Super Admin';
    return opt === 'Admin' || opt === 'Super Admin';
  };

  if (collapsed) {
    return (
      <div className="fixed bottom-4 left-4 z-50">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          title="Expand Role Switcher"
          className="px-3 py-2 rounded-2xl bg-slate-900/95 backdrop-blur-md text-slate-200 border border-slate-700/80 shadow-2xl text-xs font-bold flex items-center gap-2 hover:bg-slate-800 transition-all"
        >
          <span className="w-2 h-2 rounded-full bg-indigo-400" />
          <span>{activeMode === 'login' ? 'Login Screen' : activeMode}</span>
          <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label="Role switcher bar"
      className="fixed bottom-4 left-4 z-50 max-w-[calc(100vw-2rem)] bg-slate-900/95 backdrop-blur-md text-slate-200 border border-slate-700/80 rounded-2xl shadow-2xl p-1.5 flex flex-wrap items-center gap-1"
    >
      <span className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 select-none">
        View:
      </span>

      {OPTIONS.map((opt) => {
        const isActive = activeMode === opt.id;
        const disabled = isDisabledOption(opt.id);
        return (
          <button
            key={opt.id}
            type="button"
            disabled={disabled}
            onClick={() => onSelectMode(opt.id)}
            title={
              disabled
                ? `Requires ${opt.id} permissions`
                : `Switch view to ${opt.label}`
            }
            className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              isActive
                ? 'bg-indigo-600 text-white shadow-sm'
                : disabled
                ? 'text-slate-600 cursor-not-allowed'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            {opt.label}
          </button>
        );
      })}

      <button
        type="button"
        onClick={() => setCollapsed(true)}
        title="Minimize role switcher"
        className="ml-0.5 p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
      </button>
    </div>
  );
};
