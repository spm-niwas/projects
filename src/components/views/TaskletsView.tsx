import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  countWords,
  enforceWordLimitText,
  formatDateDDMMYY,
  getTaskletBucket,
} from '../../lib/utils';
import {
  TASKLET_PAGE_SIZE,
  WORD_LIMITS,
  type PortalItem,
  type TaskletBucket,
} from '../../types/portal';
import { PaginationBar } from '../PaginationBar';

interface Props {
  items: PortalItem[];
  onSaveTaskletDescription: (taskletId: string, desc: string) => Promise<void>;
  onRequestTaskletAction: (tasklet: PortalItem, action: 'close' | 'abandon') => void;
  onShowToast: (msg: string) => void;
}

const BUCKETS: TaskletBucket[] = ['All', 'Overdue', 'Active', 'Abandoned', 'Closed'];

export const TaskletsView: React.FC<Props> = ({
  items,
  onSaveTaskletDescription,
  onRequestTaskletAction,
  onShowToast,
}) => {
  const [search, setSearch] = useState('');
  const [statusTab, setStatusTab] = useState<TaskletBucket>('Active');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const tasklets = useMemo(() => items.filter((i) => i.type === 'Tasklet'), [items]);

  const bucketCounts = useMemo(() => {
    const counts: Record<TaskletBucket, number> = {
      All: tasklets.length,
      Overdue: 0,
      Active: 0,
      Abandoned: 0,
      Closed: 0,
    };
    for (const t of tasklets) {
      counts[getTaskletBucket(t)] += 1;
    }
    return counts;
  }, [tasklets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasklets
      .filter((t) => {
        if (statusTab !== 'All' && getTaskletBucket(t) !== statusTab) return false;
        if (q) {
          const hay = `${t.title} ${t.description}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => String(b.lastChanged || '').localeCompare(String(a.lastChanged || '')));
  }, [tasklets, statusTab, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / TASKLET_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (safePage - 1) * TASKLET_PAGE_SIZE,
    safePage * TASKLET_PAGE_SIZE
  );

  const selectedTasklet = useMemo(
    () => tasklets.find((t) => t.id === selectedId) || null,
    [tasklets, selectedId]
  );

  const [draftDesc, setDraftDesc] = useState('');
  const [saveLabel, setSaveLabel] = useState('All changes saved');
  const debounceRef = useRef<number | null>(null);

  useEffect(() => {
    setDraftDesc(selectedTasklet?.description || '');
    setSaveLabel('All changes saved');
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
  }, [selectedTasklet?.id]);

  const commitDraftDesc = async (taskletId: string, val: string) => {
    setSaveLabel('Saving...');
    await onSaveTaskletDescription(taskletId, val.trim());
    setSaveLabel('Saved');
  };

  const handleDescChange = (val: string) => {
    const limited = enforceWordLimitText(val, WORD_LIMITS.TASKLET_DESC);
    setDraftDesc(limited);
    setSaveLabel('Typing...');
    if (!selectedTasklet) return;
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      void commitDraftDesc(selectedTasklet.id, limited);
    }, 450);
  };

  const wordsLeft = Math.max(0, WORD_LIMITS.TASKLET_DESC - countWords(draftDesc));
  const selectedBucket = selectedTasklet ? getTaskletBucket(selectedTasklet) : null;
  const isSelectedEditable =
    selectedTasklet && selectedTasklet.status === 'Active';

  const handleActionClick = (action: 'close' | 'abandon') => {
    if (!selectedTasklet) return;
    if (!draftDesc.trim()) {
      onShowToast('Please fill in the Tasklet Description before closing or abandoning.');
      return;
    }
    if (draftDesc.trim() !== (selectedTasklet.description || '').trim()) {
      void commitDraftDesc(selectedTasklet.id, draftDesc);
    }
    onRequestTaskletAction({ ...selectedTasklet, description: draftDesc.trim() }, action);
  };

  return (
    <section className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 w-full">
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
            placeholder="Search tasklets..."
            className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      <div className="flex flex-col lg:flex-row items-stretch gap-4 w-full">
        {/* Left Pane (45%): Tabs + Tasklet List */}
        <div className="w-full lg:w-[45%] flex-shrink-0 bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
          <div
            className="bg-slate-100 border-b border-slate-200 flex items-stretch divide-x divide-slate-200 select-none overflow-x-auto"
            role="tablist"
            aria-label="Tasklet status tabs"
          >
            {BUCKETS.map((bucket) => {
              const isSel = statusTab === bucket;
              return (
                <button
                  key={bucket}
                  type="button"
                  role="tab"
                  aria-selected={isSel}
                  onClick={() => {
                    setStatusTab(bucket);
                    setPage(1);
                  }}
                  className={`${
                    bucket === 'Abandoned' ? 'flex-[1.25]' : 'flex-1'
                  } min-w-0 px-1.5 py-3 text-xs transition-all text-center whitespace-nowrap border-b-2 ${
                    isSel
                      ? 'font-extrabold bg-white text-emerald-700 border-emerald-600 shadow-xs'
                      : 'font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 border-transparent'
                  }`}
                >
                  {bucket}{' '}
                  <span
                    className={`ml-0.5 inline-flex items-center justify-center px-1.5 py-0.5 rounded-full text-[11px] font-bold ${
                      isSel ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200/80 text-slate-700'
                    }`}
                  >
                    {bucketCounts[bucket]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="p-3 flex flex-col gap-2 w-full">
            {pageItems.length === 0 ? (
              <div className="w-full py-10 text-center text-xs sm:text-sm text-slate-400">
                No {statusTab.toLowerCase()} tasklets found.
              </div>
            ) : (
              pageItems.map((t) => {
                const isSel = selectedId === t.id;
                const bucket = getTaskletBucket(t);
                const badgeCls =
                  bucket === 'Overdue'
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : bucket === 'Closed'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : bucket === 'Abandoned'
                    ? 'bg-slate-100 text-slate-600 border-slate-200'
                    : 'bg-indigo-50 text-indigo-700 border-indigo-200';
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedId(t.id)}
                    className={`w-full text-left px-3.5 py-3 rounded-xl border transition-all ${
                      isSel
                        ? 'bg-emerald-50/70 border-emerald-400 shadow-xs'
                        : 'bg-white hover:bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                        {t.title}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${badgeCls}`}
                      >
                        {bucket}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-1 text-[11px] text-slate-500">
                      <span className="truncate">
                        {t.description || <span className="italic text-slate-400">No description</span>}
                      </span>
                      <span className="font-semibold whitespace-nowrap">
                        {formatDateDDMMYY(t.dueDate)} {t.deadlineTime}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <PaginationBar
            embedded
            totalItems={filtered.length}
            currentPage={safePage}
            pageSize={TASKLET_PAGE_SIZE}
            onPageChange={setPage}
          />
        </div>

        {/* Right Pane (55%): Tasklet Details Workspace */}
        <div className="w-full lg:flex-1 min-w-0 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col justify-between min-h-[360px]">
          {!selectedTasklet ? (
            <div className="flex-1 flex items-center justify-center text-center text-xs sm:text-sm text-slate-400">
              Select a tasklet on the left to view details.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-emerald-100 text-emerald-800">
                      Tasklet
                    </span>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border border-slate-200 bg-slate-50 text-slate-700">
                      {selectedBucket}
                    </span>
                  </div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900 break-words">
                    {selectedTasklet.title}
                  </h2>
                </div>
                <div className="text-right text-xs text-slate-500">
                  <div className="font-bold text-slate-800">
                    Deadline: {formatDateDDMMYY(selectedTasklet.dueDate)}{' '}
                    {selectedTasklet.deadlineTime}
                  </div>
                  <div className="text-[11px] mt-0.5">
                    Created {formatDateDDMMYY(selectedTasklet.createdDate)}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Description <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex items-center gap-3 text-[11px]">
                    <span className="font-medium text-slate-400">{saveLabel}</span>
                    <span
                      className={`font-semibold ${
                        wordsLeft === 0 ? 'text-rose-600' : 'text-slate-500'
                      }`}
                    >
                      {wordsLeft} {wordsLeft === 1 ? 'word' : 'words'} left
                    </span>
                  </div>
                </div>
                <textarea
                  rows={5}
                  disabled={!isSelectedEditable}
                  value={draftDesc}
                  onChange={(e) => handleDescChange(e.target.value)}
                  onBlur={() => {
                    if (isSelectedEditable && selectedTasklet) {
                      if (debounceRef.current) window.clearTimeout(debounceRef.current);
                      void commitDraftDesc(selectedTasklet.id, draftDesc);
                    }
                  }}
                  placeholder="Write concise action notes for this tasklet (max 50 words, required before closing)..."
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white disabled:opacity-70"
                />
              </div>

              {selectedTasklet.status === 'Abandoned' && selectedTasklet.abandonReason && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800">
                  <span className="font-bold">Abandonment Reason:</span>{' '}
                  {selectedTasklet.abandonReason}
                </div>
              )}

              {isSelectedEditable && (
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleActionClick('abandon')}
                    className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold transition-colors"
                  >
                    Abandoned
                  </button>
                  <button
                    type="button"
                    onClick={() => handleActionClick('close')}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                  >
                    Close
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
