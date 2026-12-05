import React, { useMemo, useState } from 'react';
import {
  formatRelativeDueLabel,
  formatRelativeLastChangedLabel,
  stripHtmlTagsToPlainText,
} from '../../lib/utils';
import { PAGE_SIZE, type DirectoryMember, type PortalItem } from '../../types/portal';
import { StatusBadge, TypeBadge } from '../Badges';
import { PaginationBar } from '../PaginationBar';

interface Props {
  items: PortalItem[];
  members: DirectoryMember[];
  onOpenItem: (itemId: string) => void;
}

export const ProjectsView: React.FC<Props> = ({ items, members, onOpenItem }) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Active' | 'All' | 'Completed' | 'Abandoned'>('Active');
  const [page, setPage] = useState(1);

  const getMemberName = (id: string) =>
    members.find((m) => m.id === id)?.name || 'Unassigned';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((i) => i.type === 'Project')
      .filter((i) => (statusFilter === 'All' ? true : i.status === statusFilter))
      .filter((i) => {
        if (!q) return true;
        const plainDesc = stripHtmlTagsToPlainText(i.description);
        return `${i.title} ${plainDesc} ${getMemberName(i.nodalId)}`.toLowerCase().includes(q);
      })
      .sort((a, b) => String(b.lastChanged || '').localeCompare(String(a.lastChanged || '')));
  }, [items, statusFilter, search, members]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <section className="space-y-4 min-w-0">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3 w-full">
        <div className="relative flex-1 min-w-[200px]">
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
            placeholder="Search projects..."
            className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as typeof statusFilter);
            setPage(1);
          }}
          className="text-xs sm:text-sm font-medium bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="Active">Active</option>
          <option value="All">All</option>
          <option value="Completed">Completed</option>
          <option value="Abandoned">Abandoned</option>
        </select>
      </div>

      <div className="w-full space-y-2.5">
        <div className="hidden md:grid md:grid-cols-12 items-center gap-3 px-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
          <div className="md:col-span-1">Status</div>
          <div className="md:col-span-3">Name</div>
          <div className="md:col-span-4">Description</div>
          <div className="md:col-span-2">Nodal</div>
          <div className="md:col-span-2 text-right">Dates</div>
        </div>

        <div className="flex flex-col gap-2.5 w-full">
          {pageItems.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs sm:text-sm text-slate-400">
              No matching projects found.
            </div>
          ) : (
            pageItems.map((item) => {
              const plainDesc = stripHtmlTagsToPlainText(item.description);
              const dueInfo = formatRelativeDueLabel(item.dueDate, item.status);
              const lastChangedLabel = formatRelativeLastChangedLabel(item.lastChanged);
              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenItem(item.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenItem(item.id);
                    }
                  }}
                  className="group w-full bg-white hover:bg-indigo-50/40 rounded-2xl border border-slate-200 hover:border-indigo-300 px-4 py-3.5 shadow-xs hover:shadow-sm transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <div className="grid grid-cols-1 md:grid-cols-12 items-start gap-2.5 md:gap-3">
                    <div className="md:col-span-1 flex flex-wrap md:flex-col items-center md:items-start gap-1.5 min-w-0">
                      <StatusBadge status={item.status} />
                      <TypeBadge type={item.type} />
                    </div>
                    <div className="md:col-span-3 min-w-0">
                      <div className="text-sm font-bold text-slate-900 group-hover:text-indigo-700 transition-colors line-clamp-2 break-words">
                        {item.title}
                      </div>
                    </div>
                    <div className="md:col-span-4 text-xs text-slate-600 min-w-0">
                      <p className="line-clamp-2 leading-relaxed break-words">
                        {plainDesc || <span className="italic text-slate-400">No description</span>}
                      </p>
                    </div>
                    <div className="md:col-span-2 min-w-0">
                      <div className="text-xs font-bold text-slate-800 truncate">
                        {getMemberName(item.nodalId)}
                      </div>
                    </div>
                    <div className="md:col-span-2 flex md:flex-col items-center md:items-end justify-between md:justify-start min-w-0 md:text-right">
                      <div>
                        <div className={`text-xs font-bold ${dueInfo.cls} whitespace-nowrap`}>
                          {dueInfo.text}
                        </div>
                        <div className="text-xs text-slate-600 whitespace-nowrap">
                          {lastChangedLabel}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <PaginationBar
          totalItems={filtered.length}
          currentPage={safePage}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>
    </section>
  );
};
