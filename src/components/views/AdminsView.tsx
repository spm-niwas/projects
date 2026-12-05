import React, { useMemo, useState } from 'react';
import { formatLastLoginUsageDisplay } from '../../lib/utils';
import { PAGE_SIZE, type WorkspaceUser } from '../../types/portal';
import { PaginationBar } from '../PaginationBar';

interface Props {
  users: WorkspaceUser[];
  onOpenAddAdmin: () => void;
  onOpenEditUser: (user: WorkspaceUser) => void;
  onOpenRemoveUser: (user: WorkspaceUser) => void;
  onOpenWelcomeEmail: (user: WorkspaceUser) => void;
}

export const AdminsView: React.FC<Props> = ({
  users,
  onOpenAddAdmin,
  onOpenEditUser,
  onOpenRemoveUser,
  onOpenWelcomeEmail,
}) => {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const filteredAdmins = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users
      .filter((u) => u.role === 'Admin')
      .filter((u) => {
        if (!q) return true;
        return `${u.name} ${u.email}`.toLowerCase().includes(q);
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [users, search]);

  const totalPages = Math.max(1, Math.ceil(filteredAdmins.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageAdmins = filteredAdmins.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <section className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-extrabold text-slate-900">
            Workspace Administrators ({filteredAdmins.length})
          </h2>
          <p className="text-xs text-slate-500">
            Admins manage projects, tasks, users, and email/Drive configuration.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 flex-1 justify-end min-w-[240px]">
          <div className="relative flex-1 max-w-xs min-w-[180px]">
            <svg
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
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
              placeholder="Search admins..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <button
            type="button"
            onClick={onOpenAddAdmin}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            Add Admin
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Google Email</th>
                <th className="py-3 px-4">Last Login</th>
                <th className="py-3 px-4">Usage (30d)</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {pageAdmins.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    No Admins added yet. Click &quot;Add Admin&quot; to designate an administrator.
                  </td>
                </tr>
              ) : (
                pageAdmins.map((u) => {
                  const usageDisp = formatLastLoginUsageDisplay(u.lastActive || u.lastLogin);
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-bold text-slate-900">{u.name}</td>
                      <td className="py-3 px-4 text-slate-600 font-mono text-xs">{u.email}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800">{usageDisp.firstLine}</div>
                        <div className="text-[11px] text-slate-500">{usageDisp.secondLine}</div>
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-800">
                        {Number(u.usageHoursLast30Days || 0).toFixed(1)} hrs
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenWelcomeEmail(u)}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-xs font-semibold transition-colors"
                          >
                            Welcome Email
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenEditUser(u)}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenRemoveUser(u)}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition-colors"
                          >
                            Remove
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          embedded
          totalItems={filteredAdmins.length}
          currentPage={safePage}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>
    </section>
  );
};
