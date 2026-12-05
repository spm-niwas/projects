import React from 'react';
import type { TabId } from '../types/portal';
import { SpmNiwasLogo } from './SpmNiwasLogo';

interface Props {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  counts: {
    overview: number;
    projects: number;
    tasks: number;
    proposals: number;
  };
  canManageUsers: boolean;
  isSuperAdmin?: boolean;
}

export const Sidebar: React.FC<Props> = ({
  activeTab,
  onSelectTab,
  counts,
  canManageUsers,
  isSuperAdmin = false,
}) => {
  const isNavActive = (tab: TabId) => {
    if (tab === 'overview' && activeTab === 'overview') return true;
    if (tab === 'projects' && (activeTab === 'projects' || activeTab === 'timeline')) return true;
    if (tab === 'tasks' && activeTab === 'tasks') return true;
    if (tab === 'admins' && activeTab === 'admins') return true;
    if (tab === 'nodals' && activeTab === 'nodals') return true;
    if (tab === 'email-settings' && activeTab === 'email-settings') return true;
    return false;
  };

  const navBtnClass = (tab: TabId) =>
    `nav-btn flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all whitespace-nowrap ${
      isNavActive(tab)
        ? 'bg-indigo-600 text-white shadow-sm'
        : 'text-slate-300 hover:bg-slate-800'
    }`;

  const badgeClass = (tab: TabId) =>
    `ml-2 px-2 py-0.5 text-xs font-bold rounded-full ${
      isNavActive(tab) ? 'bg-indigo-500 text-white' : 'bg-slate-800 text-slate-300'
    }`;

  return (
    <aside className="w-full lg:w-64 bg-slate-900 text-slate-200 flex-shrink-0 flex flex-col justify-between">
      <div>
        <div className="px-5 py-4 border-b border-slate-800 flex items-center gap-3">
          <div className="w-12 h-14 rounded-2xl bg-white border border-slate-200 flex items-center justify-center flex-shrink-0 p-1 shadow-xs">
            <SpmNiwasLogo />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-extrabold tracking-tight text-white leading-tight">
              NIWAS Projects
            </div>
            <div className="text-[11px] font-medium text-slate-400 truncate">
              Manage Tasks and Projects
            </div>
          </div>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1.5 overflow-x-auto">
          {!isSuperAdmin && (
            <>
              <button type="button" onClick={() => onSelectTab('overview')} className={navBtnClass('overview')}>
                <span className="flex items-center gap-2.5">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
                    />
                  </svg>
                  Dashboard
                </span>
                <span className={badgeClass('overview')}>{counts.overview}</span>
              </button>

              <button type="button" onClick={() => onSelectTab('projects')} className={navBtnClass('projects')}>
                <span className="flex items-center gap-2.5">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"
                    />
                  </svg>
                  Projects
                </span>
                <span className={badgeClass('projects')}>{counts.projects}</span>
              </button>

              <button type="button" onClick={() => onSelectTab('tasks')} className={navBtnClass('tasks')}>
                <span className="flex items-center gap-2.5">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
                    />
                  </svg>
                  Tasks
                </span>
                <span className={badgeClass('tasks')}>{counts.tasks}</span>
              </button>
            </>
          )}

          {(isSuperAdmin || canManageUsers) && (
            <div
              className={
                isSuperAdmin
                  ? 'flex lg:flex-col gap-1.5 w-full'
                  : 'pt-3 mt-1.5 border-t border-slate-800/90 flex lg:flex-col gap-1.5'
              }
            >
              <div
                className={`${
                  isSuperAdmin ? 'flex' : 'hidden lg:flex'
                } items-center gap-2 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400`}
              >
                <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                  />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                Settings
              </div>

              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => onSelectTab('admins')}
                  className={`${navBtnClass('admins')} lg:pl-6`}
                >
                  <span className="flex items-center gap-2.5">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                      />
                    </svg>
                    Admins
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onSelectTab('nodals')}
                className={`${navBtnClass('nodals')} lg:pl-6`}
              >
                <span className="flex items-center gap-2.5">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                  </svg>
                  {isSuperAdmin ? 'Users & Permissions' : 'Users'}
                </span>
              </button>

              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => onSelectTab('email-settings')}
                  className={`${navBtnClass('email-settings')} lg:pl-6`}
                >
                  <span className="flex items-center gap-2.5">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                      />
                    </svg>
                    Email &amp; AI Inbox
                  </span>
                  {counts.proposals > 0 && (
                    <span className="ml-2 px-2 py-0.5 text-xs font-bold rounded-full bg-amber-500 text-slate-950">
                      {counts.proposals}
                    </span>
                  )}
                </button>
              )}
            </div>
          )}
        </nav>
      </div>
    </aside>
  );
};
