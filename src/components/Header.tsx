import React from 'react';
import type { TabId, UserRole } from '../types/portal';
import { SettingsGearMenu } from './SettingsGearMenu';

interface Props {
  activeTab: TabId;
  canDirectCreate: boolean;
  canAccessTasklets: boolean;
  onOpenAddTasklet: () => void;
  onOpenAddTask: () => void;
  onOpenAddProject: () => void;
  userName: string;
  userEmail: string;
  userRole: UserRole;
  photoURL?: string;
  onOpenFullCalendar: () => void;
  onReconnectDrive: () => Promise<void>;
  onSignOut: () => void;
}

const PAGE_TITLES: Record<TabId, { title: string; subtitle: string }> = {
  overview: {
    title: 'Dashboard',
    subtitle: 'Unified overview of all active SPM-NIWAS projects and tasks.',
  },
  projects: {
    title: 'Projects',
    subtitle: 'Track active institutional projects, timelines, sub-tasks, and deliverables.',
  },
  tasks: {
    title: 'Tasks',
    subtitle: 'Monitor operational tasks, aging KPIs, and nodal progress updates.',
  },
  tasklets: {
    title: 'Tasklet',
    subtitle: 'Lightweight time-bound action items with real-time deadline tracking.',
  },
  calendar: {
    title: '2026 SPM-NIWAS Office Calendar',
    subtitle: 'CGEWCC Kolkata Gazette & Restricted Holidays (NO. C.G.E.W.C.C./Kol/Holiday-2026/2025-26/16).',
  },
  nodals: {
    title: 'Users & Permissions',
    subtitle: 'Manage registered Google users, roles, usage history, and Tasklet access.',
  },
  'email-settings': {
    title: 'Email & AI Inbox',
    subtitle: 'Configure Apps Script email engine, Google Drive folder, AI Inbox triage, templates, and triggers.',
  },
  details: {
    title: 'Details',
    subtitle: '',
  },
  timeline: {
    title: 'Project Timeline',
    subtitle: '',
  },
};

export const Header: React.FC<Props> = ({
  activeTab,
  canDirectCreate,
  canAccessTasklets,
  onOpenAddTasklet,
  onOpenAddTask,
  onOpenAddProject,
  userName,
  userEmail,
  userRole,
  photoURL,
  onOpenFullCalendar,
  onReconnectDrive,
  onSignOut,
}) => {
  if (activeTab === 'details' || activeTab === 'timeline') {
    return null;
  }

  const meta = PAGE_TITLES[activeTab] || PAGE_TITLES.overview;
  const showAddTasklet = canAccessTasklets && (activeTab === 'overview' || activeTab === 'tasklets');
  const showAddTask = canDirectCreate && (activeTab === 'overview' || activeTab === 'tasks');
  const showAddProject = canDirectCreate && (activeTab === 'overview' || activeTab === 'projects');

  return (
    <header className="bg-white border-b border-slate-200 px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-20">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
          {meta.title}
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{meta.subtitle}</p>
      </div>

      <div className="flex items-center gap-2.5">
        {showAddTasklet && (
          <button
            type="button"
            onClick={onOpenAddTasklet}
            className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-all"
          >
            <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            Add Tasklet
          </button>
        )}

        {showAddTask && (
          <button
            type="button"
            onClick={onOpenAddTask}
            className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-all"
          >
            <svg className="w-4 h-4 text-indigo-600" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            Add Task
          </button>
        )}

        {showAddProject && (
          <button
            type="button"
            onClick={onOpenAddProject}
            className="px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-all"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            Add Project
          </button>
        )}

        <SettingsGearMenu
          userName={userName}
          userEmail={userEmail}
          userRole={userRole}
          photoURL={photoURL}
          onOpenFullCalendar={onOpenFullCalendar}
          onReconnectDrive={onReconnectDrive}
          onSignOut={onSignOut}
        />
      </div>
    </header>
  );
};
