import React, { useState } from 'react';
import {
  getSpmNiwasHoliday2026,
  MONTH_NAMES_2026,
  SPM_NIWAS_CALENDAR_2026,
  WEEKDAY_HEADERS_MON,
} from '../../data/calendar2026';
import { formatDateDDMMYY } from '../../lib/utils';

interface Props {
  onBack: () => void;
}

export const OfficeCalendarView: React.FC<Props> = ({ onBack }) => {
  const [selectedBanner, setSelectedBanner] = useState(
    'Click any highlighted date to view holiday details'
  );
  const pad = (n: number) => String(n).padStart(2, '0');
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  const gazettedList = Object.entries(SPM_NIWAS_CALENDAR_2026.gazettedHolidays).sort(([a], [b]) =>
    a.localeCompare(b)
  );
  const restrictedList = Object.entries(SPM_NIWAS_CALENDAR_2026.restrictedHolidays).sort(
    ([a], [b]) => a.localeCompare(b)
  );

  return (
    <section className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
            <span className="w-3 h-3 rounded-md bg-rose-600 inline-block" />
            Gazetted Holiday (Red Day)
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
            <span className="w-3 h-3 rounded-md bg-rose-50 border border-rose-200 inline-block" />
            Sunday / Saturday (Red Day)
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
            <span className="w-3 h-3 rounded-md bg-indigo-100 border border-indigo-200 inline-block" />
            Restricted Holiday
          </span>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-3 py-1.5 rounded-xl">
            {selectedBanner}
          </div>
          <button
            type="button"
            onClick={onBack}
            className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
          >
            ← Back
          </button>
        </div>
      </div>

      {/* 12-Month Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {MONTH_NAMES_2026.map((monthName, monthIdx) => {
          const firstDay = new Date(2026, monthIdx, 1);
          const startOffset = (firstDay.getDay() + 6) % 7;
          const daysInMonth = new Date(2026, monthIdx + 1, 0).getDate();

          return (
            <div
              key={monthName}
              className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5"
            >
              <div className="text-sm font-extrabold text-slate-900 border-b border-slate-100 pb-2">
                {monthName} 2026
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400">
                {WEEKDAY_HEADERS_MON.map((d, i) => (
                  <div key={i}>{d}</div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-xs">
                {Array.from({ length: startOffset }).map((_, i) => (
                  <div key={`e-${i}`} />
                ))}
                {Array.from({ length: daysInMonth }).map((_, dIdx) => {
                  const dayNum = dIdx + 1;
                  const iso = `2026-${pad(monthIdx + 1)}-${pad(dayNum)}`;
                  const hol = getSpmNiwasHoliday2026(iso);
                  const isToday = iso === todayIso;

                  let cls = 'text-slate-700 hover:bg-slate-100';
                  if (hol?.type === 'Gazetted Holiday') {
                    cls = 'bg-rose-600 text-white font-bold hover:bg-rose-700';
                  } else if (hol?.type === 'Weekly Off') {
                    cls = 'bg-rose-50 text-rose-700 font-semibold hover:bg-rose-100';
                  } else if (hol?.type === 'Restricted Holiday') {
                    cls = 'bg-indigo-100 text-indigo-800 font-semibold hover:bg-indigo-200';
                  }

                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => {
                        if (hol) {
                          setSelectedBanner(
                            `${formatDateDDMMYY(iso)} — ${hol.type}: ${hol.description}`
                          );
                        } else {
                          setSelectedBanner(`${formatDateDDMMYY(iso)} — Working Day`);
                        }
                      }}
                      title={hol ? `${hol.type}: ${hol.description}` : formatDateDDMMYY(iso)}
                      className={`h-7 flex items-center justify-center rounded-lg transition-colors ${cls} ${
                        isToday ? 'ring-2 ring-indigo-500' : ''
                      }`}
                    >
                      {dayNum}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Gazetted & Restricted Lists */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h4 className="text-sm font-extrabold text-slate-900">List of Holidays — 2026</h4>
          <span className="text-[11px] font-medium text-slate-400">
            Ref: {SPM_NIWAS_CALENDAR_2026.reference}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-extrabold text-[11px] uppercase tracking-wider">
              Gazetted Holidays (Red Days)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 pt-0.5">
              {gazettedList.map(([date, name]) => (
                <div key={date} className="flex items-start gap-2 py-1 border-b border-slate-100">
                  <span className="font-bold text-rose-700 whitespace-nowrap">
                    {formatDateDDMMYY(date)}
                  </span>
                  <span className="text-slate-700">{name}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 font-extrabold text-[11px] uppercase tracking-wider">
              Restricted Holidays
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 pt-0.5">
              {restrictedList.map(([date, name]) => (
                <div key={date} className="flex items-start gap-2 py-1 border-b border-slate-100">
                  <span className="font-bold text-indigo-700 whitespace-nowrap">
                    {formatDateDDMMYY(date)}
                  </span>
                  <span className="text-slate-700">{name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
