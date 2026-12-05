import React from 'react';

interface Props {
  message: string | null;
}

export const Toast: React.FC<Props> = ({ message }) => {
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 max-w-sm bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-xl text-xs sm:text-sm font-semibold flex items-center gap-2.5"
    >
      <span className="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0" />
      <span>{message}</span>
    </div>
  );
};
