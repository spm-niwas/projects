import React, { useMemo } from 'react';
import { formatDateDDMMYY, formatRelativeDueLabel } from '../../lib/utils';
import type { DirectoryMember, PortalItem, UserRole } from '../../types/portal';
import { StatusBadge } from '../Badges';
import { SettingsGearMenu } from '../SettingsGearMenu';

interface Props {
  project: PortalItem;
  members: DirectoryMember[];
  onBackToProject: () => void;
  onBackToDashboard: () => void;
  onBackToProjects: () => void;
  onOpenAddActivity: () => void;
  userName: string;
  userEmail: string;
  userRole: UserRole;
  photoURL?: string;
  onOpenFullCalendar: () => void;
  onReconnectDrive: () => Promise<void>;
  onSignOut: () => void;
}

interface TimelineMilestone {
  id: string;
  date: string;
  title: string;
  kind: 'Start' | 'Target' | 'Project Task' | 'Third-Party Activity';
  subtitle: string;
  completed?: boolean;
}

export const ProjectTimelineView: React.FC<Props> = ({
  project,
  members,
  onBackToProject,
  onBackToDashboard,
  onBackToProjects,
  onOpenAddActivity,
  userName,
  userEmail,
  userRole,
  photoURL,
  onOpenFullCalendar,
  onReconnectDrive,
  onSignOut,
}) => {
  const getMemberName = (id: string) =>
    members.find((m) => m.id === id)?.name || 'Unassigned';

  const milestones = useMemo(() => {
    const entries: TimelineMilestone[] = [];
    if (project.createdDate) {
      entries.push({
        id: 'start',
        date: project.createdDate.split(' ')[0],
        title: 'Project Initiated',
        kind: 'Start',
        subtitle: `Created by ${project.createdByName || getMemberName(project.nodalId)}`,
        completed: true,
      });
    }

    for (const sub of project.subTasks || []) {
      entries.push({
        id: `sub-${sub.id}`,
        date: sub.dueDate || project.dueDate || project.createdDate.split(' ')[0],
        title: sub.name,
        kind: 'Project Task',
        subtitle: `Assigned to ${getMemberName(sub.assigneeId)} • ${sub.status}`,
        completed: sub.status === 'Completed',
      });
    }

    for (const act of project.timelineActivities || []) {
      entries.push({
        id: `act-${act.id}`,
        date: act.deadline,
        title: act.name,
        kind: 'Third-Party Activity',
        subtitle: `Logged by ${act.addedBy}`,
      });
    }

    if (project.dueDate) {
      entries.push({
        id: 'target',
        date: project.dueDate.split(' ')[0],
        title: 'Target Project Completion',
        kind: 'Target',
        subtitle: formatRelativeDueLabel(project.dueDate, project.status).text,
        completed: project.status === 'Completed',
      });
    }

    return entries.sort((a, b) => a.date.localeCompare(b.date));
  }, [project, members]);

  const completedSubTasks = (project.subTasks || []).filter(
    (s) => s.status === 'Completed'
  ).length;
  const totalSubTasks = (project.subTasks || []).length;

  return (
    <section className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-500">
          <button type="button" onClick={onBackToDashboard} className="hover:text-indigo-600">
            Dashboard
          </button>
          <span>/</span>
          <button type="button" onClick={onBackToProjects} className="hover:text-indigo-600">
            Projects
          </button>
          <span>/</span>
          <button
            type="button"
            onClick={onBackToProject}
            className="hover:text-indigo-600 truncate max-w-[180px] sm:max-w-xs"
          >
            {project.title}
          </button>
          <span>/</span>
          <span className="text-slate-900 font-bold">Timeline</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBackToProject}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
          >
            ← Back to Project
          </button>
          <SettingsGearMenu
            compact
            userName={userName}
            userEmail={userEmail}
            userRole={userRole}
            photoURL={photoURL}
            onOpenFullCalendar={onOpenFullCalendar}
            onReconnectDrive={onReconnectDrive}
            onSignOut={onSignOut}
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <StatusBadge status={project.status} />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Chronological Milestone Spine
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">{project.title}</h2>
          </div>

          {project.status === 'Active' && (
            <button
              type="button"
              onClick={onOpenAddActivity}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5"
            >
              <span>+ Add Activity</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* 70% Spine */}
          <div className="lg:col-span-8 space-y-4">
            {milestones.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-400">
                No milestones or dates recorded for this project yet.
              </div>
            ) : (
              <div className="relative pl-6 border-l-2 border-indigo-200 space-y-5">
                {milestones.map((m) => {
                  const dotCls =
                    m.completed || m.kind === 'Start'
                      ? 'bg-emerald-500 ring-emerald-100'
                      : m.kind === 'Target'
                      ? 'bg-rose-500 ring-rose-100'
                      : m.kind === 'Third-Party Activity'
                      ? 'bg-amber-500 ring-amber-100'
                      : 'bg-indigo-600 ring-indigo-100';
                  return (
                    <div key={m.id} className="relative">
                      <span
                        className={`absolute -left-[31px] top-1.5 w-3.5 h-3.5 rounded-full ring-4 ${dotCls}`}
                      />
                      <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                              {m.kind}
                            </span>
                            <span className="text-xs font-bold text-indigo-700">
                              {formatDateDDMMYY(m.date)}
                            </span>
                          </div>
                          <div className="text-sm font-bold text-slate-900">{m.title}</div>
                          <div className="text-xs text-slate-500">{m.subtitle}</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 30% Summary Card */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3 text-xs">
              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Timeline Summary
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-200/70">
                <span className="text-slate-500 font-semibold">Start Date</span>
                <span className="font-bold text-slate-900">
                  {formatDateDDMMYY(project.createdDate) || '—'}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-200/70">
                <span className="text-slate-500 font-semibold">Target Date</span>
                <span className="font-bold text-slate-900">
                  {project.dueDate ? formatDateDDMMYY(project.dueDate) : 'Not set'}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-200/70">
                <span className="text-slate-500 font-semibold">Project Tasks</span>
                <span className="font-bold text-slate-900">
                  {completedSubTasks} / {totalSubTasks} Completed
                </span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500 font-semibold">Third-Party Activities</span>
                <span className="font-bold text-slate-900">
                  {(project.timelineActivities || []).length}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
