import React, { useMemo, useState } from 'react';
import { draftItemWithAI } from '../../lib/api';
import { capitalizeFirstLetter, countWords, enforceWordLimitText, formatTodayISO } from '../../lib/utils';
import { WORD_LIMITS, type DirectoryMember } from '../../types/portal';

interface SearchableMemberSelectProps {
  label: string;
  members: DirectoryMember[];
  value: string;
  onChange: (id: string) => void;
  allowEmpty?: boolean;
}

const SearchableMemberSelect: React.FC<SearchableMemberSelectProps> = ({
  label,
  members,
  value,
  onChange,
  allowEmpty = false,
}) => {
  const [filter, setFilter] = useState('');
  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return members;
    return members.filter((m) => `${m.name} ${m.role}`.toLowerCase().includes(q));
  }, [members, filter]);

  return (
    <div className="space-y-1">
      <label className="block text-xs font-bold text-slate-700">{label}</label>
      <input
        type="text"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Filter officer by name..."
        className="w-full px-3 py-1.5 rounded-t-xl bg-slate-50 border border-b-0 border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
      />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 rounded-b-xl bg-white border border-slate-200 text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
      >
        {allowEmpty && <option value="">— Optional / None —</option>}
        {filtered.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name} ({m.role})
          </option>
        ))}
      </select>
    </div>
  );
};

interface ItemCreateModalProps {
  kind: 'Project' | 'Task';
  members: DirectoryMember[];
  defaultNodalId: string;
  onClose: () => void;
  onSubmit: (payload: {
    title: string;
    description: string;
    nodalId: string;
    reportingUserId: string;
    memberIds: string[];
    dueDate: string;
  }) => Promise<void>;
  onShowToast: (msg: string, variant?: 'info' | 'success' | 'error') => void;
}

export const ItemCreateModal: React.FC<ItemCreateModalProps> = ({
  kind,
  members,
  defaultNodalId,
  onClose,
  onSubmit,
  onShowToast,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [nodalId, setNodalId] = useState(defaultNodalId || members[0]?.id || '');
  const [reportingUserId, setReportingUserId] = useState(defaultNodalId || '');
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [dueDate, setDueDate] = useState('');
  const [draftingAi, setDraftingAi] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const descWords = countWords(description);

  const handleDraftWithAi = async () => {
    if (!title.trim() && !description.trim()) {
      onShowToast('Enter a brief title or rough notes first for AI drafting.', 'info');
      return;
    }
    setDraftingAi(true);
    try {
      const res = await draftItemWithAI({
        itemType: kind,
        existingTitle: title.trim(),
        notes: description.trim(),
      });
      if (res.title) setTitle(capitalizeFirstLetter(res.title));
      if (res.description) {
        setDescription(enforceWordLimitText(res.description, WORD_LIMITS.DESCRIPTION));
      }
      onShowToast(`${kind} scope drafted with AI.`, 'success');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'AI draft failed.', 'error');
    } finally {
      setDraftingAi(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = capitalizeFirstLetter(title.trim());
    if (!cleanTitle) {
      onShowToast(`Please enter a ${kind.toLowerCase()} title.`, 'error');
      return;
    }
    if (!nodalId) {
      onShowToast('Please select a Nodal Officer.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({
        title: cleanTitle,
        description: enforceWordLimitText(description.trim(), WORD_LIMITS.DESCRIPTION),
        nodalId,
        reportingUserId,
        memberIds,
        dueDate,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-xl p-6 space-y-4 my-auto"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Add New {kind}</h2>
            <p className="text-xs text-slate-500">
              Assign a Nodal Officer &amp; Reporting Officer for automatic intimation.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold"
          >
            ✕
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-700">{kind} Title *</label>
              <button
                type="button"
                disabled={draftingAi}
                onClick={() => void handleDraftWithAi()}
                className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold border border-indigo-200 disabled:opacity-50"
              >
                {draftingAi ? 'Drafting...' : '✨ Draft with AI'}
              </button>
            </div>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`Enter ${kind.toLowerCase()} title or topic...`}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Concise Description (max {WORD_LIMITS.DESCRIPTION} words)
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) =>
                setDescription(enforceWordLimitText(e.target.value, WORD_LIMITS.DESCRIPTION))
              }
              placeholder="Optional scope notes (or click Draft with AI above)..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="text-[11px] text-slate-400 mt-0.5 text-right">
              {descWords}/{WORD_LIMITS.DESCRIPTION} words
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SearchableMemberSelect
              label="Nodal Officer *"
              members={members}
              value={nodalId}
              onChange={setNodalId}
            />
            <SearchableMemberSelect
              label="Reporting Officer"
              members={members}
              value={reportingUserId}
              onChange={setReportingUserId}
              allowEmpty
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Target Deadline</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {kind === 'Project' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Team Members (Optional)
                </label>
                <div className="max-h-24 overflow-y-auto custom-scrollbar p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1 text-xs">
                  {members.map((m) => (
                    <label key={m.id} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={memberIds.includes(m.id)}
                        onChange={() =>
                          setMemberIds((prev) =>
                            prev.includes(m.id) ? prev.filter((id) => id !== m.id) : [...prev, m.id]
                          )
                        }
                        className="rounded text-indigo-600"
                      />
                      <span className="truncate">{m.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold disabled:opacity-50"
          >
            {submitting ? 'Creating...' : `Create ${kind}`}
          </button>
        </div>
      </form>
    </div>
  );
};

interface TaskletCreateModalProps {
  members: DirectoryMember[];
  defaultNodalId: string;
  onClose: () => void;
  onSubmit: (payload: {
    description: string;
    dueDate: string;
    deadlineTime: string;
    nodalId: string;
  }) => Promise<void>;
  onShowToast: (msg: string, variant?: 'info' | 'success' | 'error') => void;
}

export const TaskletCreateModal: React.FC<TaskletCreateModalProps> = ({
  members,
  defaultNodalId,
  onClose,
  onSubmit,
  onShowToast,
}) => {
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(formatTodayISO());
  const [deadlineTime, setDeadlineTime] = useState('17:30');
  const [nodalId, setNodalId] = useState(defaultNodalId || members[0]?.id || '');
  const [submitting, setSubmitting] = useState(false);

  const words = countWords(description);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = capitalizeFirstLetter(description.trim());
    if (!clean) {
      onShowToast('Please enter a concise Tasklet action item.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({
        description: enforceWordLimitText(clean, WORD_LIMITS.TASKLET_DESC),
        dueDate,
        deadlineTime,
        nodalId,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-lg p-6 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Add Tasklet</h2>
            <p className="text-xs text-slate-500">
              Lightweight time-bound action item (max 50 words).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold"
          >
            ✕
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Tasklet Action Description *
            </label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) =>
                setDescription(enforceWordLimitText(e.target.value, WORD_LIMITS.TASKLET_DESC))
              }
              placeholder="e.g. Confirm venue seating layout and audio check with NIC team..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="text-[11px] text-slate-400 mt-0.5 text-right">
              {words}/{WORD_LIMITS.TASKLET_DESC} words
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Due Date *</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Due Time *</label>
              <input
                type="time"
                required
                value={deadlineTime}
                onChange={(e) => setDeadlineTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <SearchableMemberSelect
            label="Responsible Officer *"
            members={members}
            value={nodalId}
            onChange={setNodalId}
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold disabled:opacity-50"
          >
            {submitting ? 'Adding...' : 'Create Tasklet'}
          </button>
        </div>
      </form>
    </div>
  );
};

interface TimelineActivityModalProps {
  onClose: () => void;
  onSubmit: (name: string, deadline: string) => Promise<void>;
}

export const TimelineActivityModal: React.FC<TimelineActivityModalProps> = ({
  onClose,
  onSubmit,
}) => {
  const [name, setName] = useState('');
  const [deadline, setDeadline] = useState(formatTodayISO());
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !deadline) return;
    setSubmitting(true);
    try {
      await onSubmit(capitalizeFirstLetter(name.trim()), deadline);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-base font-extrabold text-slate-900">Add Third-Party Activity</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold"
          >
            ✕
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Activity / External Milestone *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. CPWD Tender Scrutiny Clearance"
              className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Milestone Date *</label>
            <input
              type="date"
              required
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50"
          >
            {submitting ? 'Saving...' : 'Add Activity'}
          </button>
        </div>
      </form>
    </div>
  );
};
