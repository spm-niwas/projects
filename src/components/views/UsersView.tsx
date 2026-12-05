import React, { useMemo, useState } from 'react';
import { formatLastLoginUsageDisplay } from '../../lib/utils';
import {
  BOOTSTRAP_SUPER_ADMIN_EMAIL,
  PAGE_SIZE,
  type PortalItem,
  type UserRole,
  type UsersSubTab,
  type WorkspaceUser,
} from '../../types/portal';
import { PaginationBar } from '../PaginationBar';

interface Props {
  users: WorkspaceUser[];
  items: PortalItem[];
  currentUserRole: UserRole;
  onOpenAddUser: () => void;
  onOpenEditUser: (user: WorkspaceUser) => void;
  onOpenRemoveUser: (user: WorkspaceUser) => void;
  onOpenWelcomeEmail: (user: WorkspaceUser) => void;
  onToggleTaskletAccess: (user: WorkspaceUser, enabled: boolean) => Promise<void>;
}

export const UsersView: React.FC<Props> = ({
  users,
  items,
  currentUserRole,
  onOpenAddUser,
  onOpenEditUser,
  onOpenRemoveUser,
  onOpenWelcomeEmail,
  onToggleTaskletAccess,
}) => {
  const [subTab, setSubTab] = useState<UsersSubTab>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const isSuperAdmin = currentUserRole === 'Super Admin';
  const canManageUsers = currentUserRole === 'Admin' || currentUserRole === 'Super Admin';

  const activeItemsByNodal = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const it of items) {
      if (it.status === 'Active' && it.nodalId) {
        counts[it.nodalId] = (counts[it.nodalId] || 0) + 1;
      }
    }
    return counts;
  }, [items]);

  const sortedFilteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...users]
      .filter((u) => {
        if (!q) return true;
        return `${u.name} ${u.email} ${u.role}`.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        if (a.role === 'Super Admin' && b.role !== 'Super Admin') return -1;
        if (b.role === 'Super Admin' && a.role !== 'Super Admin') return 1;
        return a.name.localeCompare(b.name);
      });
  }, [users, search]);

  const totalPages = Math.max(1, Math.ceil(sortedFilteredUsers.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageUsers = sortedFilteredUsers.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const getRoleBadgeCls = (role: UserRole) =>
    role === 'Super Admin'
      ? 'bg-purple-100 text-purple-800 border-purple-200'
      : role === 'Admin'
      ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
      : 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <section className="space-y-4">
      {/* Top Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl"
          role="tablist"
          aria-label="Users sub-tabs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'all'}
            onClick={() => {
              setSubTab('all');
              setPage(1);
            }}
            className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm transition-all ${
              subTab === 'all'
                ? 'font-extrabold bg-white text-slate-900 shadow-xs'
                : 'font-semibold text-slate-600 hover:text-slate-900'
            }`}
          >
            All Users
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'usage'}
            onClick={() => {
              setSubTab('usage');
              setPage(1);
            }}
            className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm transition-all ${
              subTab === 'usage'
                ? 'font-extrabold bg-white text-slate-900 shadow-xs'
                : 'font-semibold text-slate-600 hover:text-slate-900'
            }`}
          >
            Usage History
          </button>
          {isSuperAdmin && (
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'tasklet'}
              onClick={() => {
                setSubTab('tasklet');
                setPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm transition-all ${
                subTab === 'tasklet'
                  ? 'font-extrabold bg-white text-slate-900 shadow-xs'
                  : 'font-semibold text-slate-600 hover:text-slate-900'
              }`}
            >
              Tasklet
            </button>
          )}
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
              placeholder="Search users..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {canManageUsers && (
            <button
              type="button"
              onClick={onOpenAddUser}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              Add User
            </button>
          )}
        </div>
      </div>

      {/* ALL USERS TAB */}
      {subTab === 'all' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Google Email</th>
                  <th className="py-3 px-4">Permission Role</th>
                  <th className="py-3 px-4">Nodal Assignments</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {pageUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      No matching users found.
                    </td>
                  </tr>
                ) : (
                  pageUsers.map((u) => {
                    const isProtected =
                      u.role === 'Super Admin' ||
                      u.emailLower === BOOTSTRAP_SUPER_ADMIN_EMAIL;
                    const activeCount = activeItemsByNodal[u.id] || 0;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-bold text-slate-900">{u.name}</td>
                        <td className="py-3 px-4 text-slate-600 font-mono text-xs">{u.email}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getRoleBadgeCls(
                              u.role
                            )}`}
                          >
                            {u.role}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-700 font-semibold">
                          {activeCount} active {activeCount === 1 ? 'item' : 'items'}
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
                            {canManageUsers && !isProtected && (
                              <>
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
                              </>
                            )}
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
            totalItems={sortedFilteredUsers.length}
            currentPage={safePage}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* USAGE HISTORY TAB */}
      {subTab === 'usage' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Last Login</th>
                  <th className="py-3 px-4 text-right">Usage in Last 30 Days</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {pageUsers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-400">
                      No matching users found.
                    </td>
                  </tr>
                ) : (
                  pageUsers.map((u) => {
                    const usageDisp = formatLastLoginUsageDisplay(u.lastActive || u.lastLogin);
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{u.name}</div>
                          <div className="text-[11px] text-slate-500 font-mono">{u.email}</div>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getRoleBadgeCls(
                              u.role
                            )}`}
                          >
                            {u.role}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-800">{usageDisp.firstLine}</div>
                          <div className="text-[11px] text-slate-500">{usageDisp.secondLine}</div>
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-slate-800">
                          {Number(u.usageHoursLast30Days || 0).toFixed(1)} hrs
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
            totalItems={sortedFilteredUsers.length}
            currentPage={safePage}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* TASKLET ACCESS TAB (SUPER ADMIN ONLY) */}
      {subTab === 'tasklet' && isSuperAdmin && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 bg-indigo-50/60 border-b border-indigo-100 text-xs text-indigo-900">
            Enabling Tasklet access for a member automatically grants lightweight Tasklet workspace
            visibility and dispatches a notification email via Apps Script.
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Officer</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4 text-right">Tasklet Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {sortedFilteredUsers.map((u) => {
                  const isAlwaysEnabled = u.role === 'Super Admin' || u.role === 'Admin';
                  const checked = isAlwaysEnabled || Boolean(u.taskletEnabled);
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{u.name}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{u.email}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getRoleBadgeCls(
                            u.role
                          )}`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {isAlwaysEnabled ? (
                          <span className="text-xs font-semibold text-emerald-700">
                            Always Enabled ({u.role})
                          </span>
                        ) : (
                          <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={togglingId === u.id}
                              onChange={async (e) => {
                                setTogglingId(u.id);
                                try {
                                  await onToggleTaskletAccess(u, e.target.checked);
                                } finally {
                                  setTogglingId(null);
                                }
                              }}
                              className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                            />
                            <span className="text-xs font-semibold text-slate-700">
                              {checked ? 'Enabled' : 'Disabled'}
                            </span>
                          </label>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
