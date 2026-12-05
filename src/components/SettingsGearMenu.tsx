import React, { useEffect, useRef, useState } from 'react';
import {
  getSpmNiwasHoliday2026,
  MONTH_NAMES_2026,
  SPM_NIWAS_CALENDAR_2026,
  WEEKDAY_HEADERS_MON,
} from '../data/calendar2026';
import { getInMemoryDriveToken } from '../lib/firebase';
import { formatDateDDMMYY } from '../lib/utils';
import type { UserRole } from '../types/portal';

interface Props {
  userName: string;
  userEmail: string;
  userRole: UserRole;
  photoURL?: string;
  onOpenFullCalendar: () => void;
  onReconnectDrive: () => Promise<void>;
  onSignOut: () => void;
  compact?: boolean;
}

export const SettingsGearMenu: React.FC<Props> = ({
  userName,
  userEmail,
  userRole,
  photoURL,
  onOpenFullCalendar,
  onReconnectDrive,
  onSignOut,
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const now = new Date();
  const displayYear = 2026;
  const displayMonth = now.getFullYear() === 2026 ? now.getMonth() : 0;
  const [miniMonth, setMiniMonth] = useState(displayMonth);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, []);

  const firstDay = new Date(displayYear, miniMonth, 1);
  const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(displayYear, miniMonth + 1, 0).getDate();
  const pad = (n: number) => String(n).padStart(2, '0');
  const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  // Next upcoming Gazetted or Restricted holiday in 2026
  const allHolidays = [
    ...Object.entries(SPM_NIWAS_CALENDAR_2026.gazettedHolidays).map(([d, desc]) => ({
      date: d,
      desc,
      kind: 'Gazetted',
    })),
    ...Object.entries(SPM_NIWAS_CALENDAR_2026.restrictedHolidays).map(([d, desc]) => ({
      date: d,
      desc,
      kind: 'Restricted',
    })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  const nextHoliday = allHolidays.find((h) => h.date >= todayStr) || allHolidays[0];
  const hasDriveToken = Boolean(getInMemoryDriveToken());

  const roleBadgeCls =
    userRole === 'Super Admin'
      ? 'bg-purple-100 text-purple-800'
      : userRole === 'Admin'
      ? 'bg-indigo-100 text-indigo-800'
      : 'bg-slate-100 text-slate-700';

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        title="User Profile & Session"
        className={`${
          compact ? 'p-2' : 'p-2.5'
        } rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors`}
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
          />
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      </button>

      {open && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-200 p-4 z-50 space-y-3"
        >
          <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
            {photoURL ? (
              <img
                src={photoURL}
                alt={userName}
                className="w-10 h-10 rounded-full object-cover border border-slate-200 flex-shrink-0"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-extrabold text-sm flex-shrink-0">
                {userName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-sm font-extrabold text-slate-900 truncate">{userName}</div>
              <div className="text-[11px] text-slate-500 truncate">{userEmail}</div>
              <span className={`inline-flex mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${roleBadgeCls}`}>
                {userRole}
              </span>
            </div>
          </div>

          {/* Google Drive Connection Indicator */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
            <div className="min-w-0">
              <div className="font-bold text-slate-800">Google Drive</div>
              <div className="text-[10px] text-slate-500">
                {hasDriveToken ? 'Authorized in session' : 'Reconnect required for uploads'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                void onReconnectDrive();
              }}
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-indigo-50 hover:text-indigo-700 text-[11px] font-bold text-slate-700 transition-colors"
            >
              {hasDriveToken ? 'Refresh' : 'Connect'}
            </button>
          </div>

          {/* Mini 2026 Office Calendar */}
          <div className="rounded-xl border border-slate-200/80 p-3 bg-slate-50/50 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-800">
                {MONTH_NAMES_2026[miniMonth]} 2026
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setMiniMonth((m) => (m === 0 ? 11 : m - 1))}
                  className="w-6 h-6 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-600"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={() => setMiniMonth((m) => (m === 11 ? 0 : m + 1))}
                  className="w-6 h-6 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-600"
                >
                  ›
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400">
              {WEEKDAY_HEADERS_MON.map((d, i) => (
                <div key={i}>{d}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px]">
              {Array.from({ length: startOffset }).map((_, i) => (
                <div key={`empty-${i}`} />
              ))}
              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const dayNum = idx + 1;
                const iso = `2026-${pad(miniMonth + 1)}-${pad(dayNum)}`;
                const hol = getSpmNiwasHoliday2026(iso);
                const isToday = iso === todayStr;

                let cellCls = 'text-slate-700 hover:bg-slate-200/60';
                if (hol?.type === 'Gazetted Holiday') {
                  cellCls = 'bg-rose-600 text-white font-bold';
                } else if (hol?.type === 'Weekly Off') {
                  cellCls = 'bg-rose-50 text-rose-700 font-semibold';
                } else if (hol?.type === 'Restricted Holiday') {
                  cellCls = 'bg-indigo-100 text-indigo-800 font-semibold';
                }

                return (
                  <div
                    key={iso}
                    title={hol ? `${hol.type}: ${hol.description}` : formatDateDDMMYY(iso)}
                    className={`h-6 flex items-center justify-center rounded-md ${cellCls} ${
                      isToday ? 'ring-2 ring-indigo-500' : ''
                    }`}
                  >
                    {dayNum}
                  </div>
                );
              })}
            </div>

            {nextHoliday && (
              <div className="text-[10px] text-slate-600 pt-1 border-t border-slate-200/70 truncate">
                <span className="font-bold text-slate-800">Next:</span>{' '}
                {formatDateDDMMYY(nextHoliday.date)} • {nextHoliday.desc}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenFullCalendar();
              }}
              className="w-full py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 text-xs font-bold transition-colors"
            >
              Open Full 2026 Calendar
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onSignOut();
            }}
            className="w-full py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-colors"
          >
            Sign Out
          </button>
        </div>
      )}
    </div>
  );
};
