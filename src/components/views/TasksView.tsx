import React, { useMemo, useState } from 'react';
import {
  formatDateDDMMYY,
  getTaskAgeDays,
  stripHtmlTagsToPlainText,
} from '../../lib/utils';
import {
  PAGE_SIZE,
  type DirectoryMember,
  type PortalItem,
  type TaskAgeFilter,
} from '../../types/portal';
import { StatusBadge } from '../Badges';
import { PaginationBar } from '../PaginationBar';

interface Props {
  items: PortalItem[];
  members: DirectoryMember[];
  onOpenItem: (itemId: string) => void;
}

export const TasksView: React.FC<Props> = ({ items, members, onOpenItem }) => {
  const [search, setSearch] = useState('');
  const [statusTab, setStatusTab] = useState<'Active' | 'Completed' | 'Abandoned'>('Active');
  const [ageFilter, setAgeFilter] = useState<TaskAgeFilter>('all');
  const [page, setPage] = useState(1);

  const getMemberName = (id: string) =>
    members.find((m) => m.id === id)?.name || 'Unassigned';

  const allTasks = useMemo(() => items.filter((i) => i.type === 'Task'), [items]);
  const activeTasks = useMemo(
    () => allTasks.filter((t) => t.status === 'Active'),
    [allTasks]
  );

  const kpiStats = useMemo(() => {
    let oldestTask: PortalItem | null = null;
    let oldestAge = -1;
    let gt7Count = 0;
    let gt30Count = 0;

    for (const t of activeTasks) {
      const age = getTaskAgeDays(t);
      if (age > oldestAge) {
        oldestAge = age;
        oldestTask = t;
      }
      if (age > 7) gt7Count += 1;
      if (age > 30) gt30Count += 1;
    }

    return {
      activeCount: activeTasks.length,
      oldestTask,
      oldestAge: oldestAge >= 0 ? oldestAge : 0,
      gt7Count,
      gt30Count,
    };
  }, [activeTasks]);

  const applyAgeFilter = (next: TaskAgeFilter) => {
    setAgeFilter(next);
    if (next !== 'all') {
      setStatusTab('Active');
    }
    setPage(1);
  };

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allTasks
      .filter((t) => {
        if (ageFilter !== 'all') {
          if (t.status !== 'Active') return false;
          const age = getTaskAgeDays(t);
          if (ageFilter === 'oldest' && kpiStats.oldestTask && t.id !== kpiStats.oldestTask.id) {
            return false;
          }
          if (ageFilter === 'gt7' && age <= 7) return false;
          if (ageFilter === 'gt30' && age <= 30) return false;
        } else if (t.status !== statusTab) {
          return false;
        }
        if (q) {
          const plainDesc = stripHtmlTagsToPlainText(t.description);
          const hay = `${t.title} ${plainDesc} ${getMemberName(t.nodalId)}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => String(b.lastChanged || '').localeCompare(String(a.lastChanged || '')));
  }, [allTasks, statusTab, ageFilter, search, members, kpiStats.oldestTask]);

  const totalPages = Math.max(1, Math.ceil(filteredTasks.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filteredTasks.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const ageBannerLabel =
    ageFilter === 'oldest'
      ? `Showing Oldest Active Task (${kpiStats.oldestAge} ${kpiStats.oldestAge === 1 ? 'Day' : 'Days'})`
      : ageFilter === 'gt7'
      ? 'Showing Active Tasks older than 7 days'
      : ageFilter === 'gt30'
      ? 'Showing Active Tasks older than 30 days'
      : '';

  return (
    <section className="space-y-4">
      {/* 4 Clickable Aging KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Active Tasks
            </span>
            <span className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2"
                />
              </svg>
            </span>
          </div>
          <button
            type="button"
            onClick={() => applyAgeFilter('all')}
            title="Show all active tasks"
            className="text-2xl sm:text-3xl font-extrabold text-slate-900 hover:text-indigo-600 transition-colors mt-2.5 text-left focus:outline-none"
          >
            {kpiStats.activeCount}
          </button>
          <div className="text-xs text-slate-500 mt-1">Click to view all active</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Oldest Active Task
            </span>
            <span className="p-2 rounded-xl bg-amber-50 text-amber-600">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </span>
          </div>
          <button
            type="button"
            onClick={() => applyAgeFilter('oldest')}
            title="Filter to oldest active task"
            className="text-2xl sm:text-3xl font-extrabold text-slate-900 hover:text-amber-600 transition-colors mt-2.5 text-left focus:outline-none"
          >
            {kpiStats.oldestTask
              ? `${kpiStats.oldestAge} ${kpiStats.oldestAge === 1 ? 'Day' : 'Days'}`
              : '0 Days'}
          </button>
          <div className="text-xs text-slate-500 mt-1 truncate">
            {kpiStats.oldestTask ? kpiStats.oldestTask.title : 'No active tasks'}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Older Than 7 Days
            </span>
            <span className="p-2 rounded-xl bg-orange-50 text-orange-600">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
            </span>
          </div>
          <button
            type="button"
            onClick={() => applyAgeFilter('gt7')}
            title="Filter active tasks older than 7 days"
            className="text-2xl sm:text-3xl font-extrabold text-slate-900 hover:text-orange-600 transition-colors mt-2.5 text-left focus:outline-none"
          >
            {kpiStats.gt7Count}
          </button>
          <div className="text-xs text-slate-500 mt-1">Click to filter &gt; 7 days</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Older Than 30 Days
            </span>
            <span className="p-2 rounded-xl bg-rose-50 text-rose-600">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
            </span>
          </div>
          <button
            type="button"
            onClick={() => applyAgeFilter('gt30')}
            title="Filter active tasks older than 30 days"
            className="text-2xl sm:text-3xl font-extrabold text-slate-900 hover:text-rose-600 transition-colors mt-2.5 text-left focus:outline-none"
          >
            {kpiStats.gt30Count}
          </button>
          <div className="text-xs text-slate-500 mt-1">Click to filter &gt; 30 days</div>
        </div>
      </div>

      {/* Active Age Filter Banner */}
      {ageFilter !== 'all' && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-indigo-900">{ageBannerLabel}</span>
          <button
            type="button"
            onClick={() => applyAgeFilter('all')}
            className="px-3 py-1 rounded-lg bg-white border border-indigo-200 hover:bg-indigo-100 text-indigo-900 font-bold transition-colors"
          >
            Clear Filter
          </button>
        </div>
      )}

      {/* Search & Status Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3 w-full">
        <div className="relative flex-1 min-w-[220px]">
          <svg
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search tasks..."
            className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div
          className="inline-flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl flex-shrink-0"
          role="tablist"
          aria-label="Task status tabs"
        >
          {(['Active', 'Completed', 'Abandoned'] as const).map((tab) => {
            const isSel = ageFilter === 'all' ? statusTab === tab : tab === 'Active';
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={isSel}
                onClick={() => {
                  setStatusTab(tab);
                  setAgeFilter('all');
                  setPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm transition-all ${
                  isSel
                    ? 'font-extrabold bg-white text-slate-900 shadow-xs'
                    : 'font-semibold text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>
      </div>

      {/* #1, #2 Numbered Task Cards */}
      {pageItems.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs sm:text-sm text-slate-400">
          No matching tasks found.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 w-full">
          {pageItems.map((task, idx) => {
            const cardNumber = (safePage - 1) * PAGE_SIZE + idx + 1;
            const plainDesc = stripHtmlTagsToPlainText(task.description);
            const latestUpdate =
              task.updates && task.updates.length > 0
                ? task.updates[task.updates.length - 1]
                : null;
            const cardTone =
              task.status === 'Completed'
                ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 hover:border-emerald-300'
                : task.status === 'Abandoned'
                ? 'bg-rose-50 hover:bg-rose-100 border-rose-200 hover:border-rose-300'
                : 'bg-indigo-50 hover:bg-indigo-100 border-indigo-200 hover:border-indigo-300';

            return (
              <div
                key={task.id}
                role="button"
                tabIndex={0}
                onClick={() => onOpenItem(task.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenItem(task.id);
                  }
                }}
                className={`task-row-card group rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-3.5 shadow-sm transition-all cursor-pointer ${cardTone}`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-lg text-xs font-extrabold bg-indigo-100 text-indigo-800">
                      #{cardNumber}
                    </span>
                    <StatusBadge status={task.status} />
                  </div>

                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 group-hover:text-indigo-700 transition-colors line-clamp-2 leading-snug">
                    {task.title}
                  </h3>

                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {plainDesc || <span className="italic text-slate-400">No description provided</span>}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-900/10 space-y-2 text-xs">
                  <div className="truncate">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mr-1">
                      Update:
                    </span>
                    {latestUpdate ? (
                      <span className="text-slate-700 font-medium">{latestUpdate.text}</span>
                    ) : (
                      <span className="italic text-slate-500">No updates yet</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
                    <span className="font-semibold truncate">
                      Nodal: {getMemberName(task.nodalId)}
                    </span>
                    <span className="font-bold whitespace-nowrap">
                      {task.dueDate ? `Due: ${formatDateDDMMYY(task.dueDate)}` : 'No deadline'}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <PaginationBar
        totalItems={filteredTasks.length}
        currentPage={safePage}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
    </section>
  );
};
