import React from 'react';
import type { ItemStatus, ItemType } from '../types/portal';

const STATUS_STYLES: Record<string, string> = {
  Active: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Abandoned: 'bg-rose-50 text-rose-700 border-rose-200',
  Closed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export const StatusBadge: React.FC<{ status?: ItemStatus | string }> = ({ status = 'Active' }) => {
  const cls = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${cls} whitespace-nowrap`}
    >
      {status}
    </span>
  );
};

export const TypeBadge: React.FC<{ type?: ItemType | string }> = ({ type = 'Task' }) => {
  const isProject = type === 'Project';
  if (isProject) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-indigo-100 text-indigo-800">
        Project
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-sky-100 text-sky-800">
      {type}
    </span>
  );
};
