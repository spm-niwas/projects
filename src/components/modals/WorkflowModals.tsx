import React, { useState } from 'react';
import { countWords, enforceWordLimitText } from '../../lib/utils';
import { WORD_LIMITS, type PortalItem } from '../../types/portal';

interface TaskDeadlineModalProps {
  item: PortalItem;
  onClose: () => void;
  onSave: (itemId: string, nextDueDate: string) => Promise<void>;
}

export const TaskDeadlineModal: React.FC<TaskDeadlineModalProps> = ({
  item,
  onClose,
  onSave,
}) => {
  const [dueDate, setDueDate] = useState((item.dueDate || '').split(' ')[0]);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(item.id, dueDate);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-base font-extrabold text-slate-900">Update Target Deadline</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold"
          >
            ✕
          </button>
        </div>

        <div className="space-y-2 text-xs">
          <div className="font-semibold text-slate-700 truncate">{item.title}</div>
          <label className="block font-bold text-slate-600 pt-1">New Deadline Date</label>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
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
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50"
          >
            {saving ? 'Updating...' : 'Save Deadline'}
          </button>
        </div>
      </form>
    </div>
  );
};

interface LifecycleActionModalProps {
  item: PortalItem;
  action: 'Completed' | 'Abandoned' | 'Reopen';
  onClose: () => void;
  onConfirm: (itemId: string, action: 'Completed' | 'Abandoned' | 'Reopen', reason?: string) => Promise<void>;
}

export const LifecycleActionModal: React.FC<LifecycleActionModalProps> = ({
  item,
  action,
  onClose,
  onConfirm,
}) => {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isAbandon = action === 'Abandoned';
  const words = countWords(reason);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAbandon && !reason.trim()) return;
    setSubmitting(true);
    try {
      await onConfirm(item.id, action, reason.trim());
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
          <h2 className="text-base font-extrabold text-slate-900">
            {action === 'Completed'
              ? `Mark ${item.type} Completed`
              : action === 'Abandoned'
              ? `Abandon ${item.type}`
              : `Reopen ${item.type}`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold"
          >
            ✕
          </button>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          {action === 'Completed'
            ? `Confirm marking "${item.title}" as Completed. Completed items move out of Active views and become read-only until reopened by an Administrator.`
            : action === 'Reopen'
            ? `Reopen "${item.title}" and restore it to Active status?`
            : `Please record a concise justification for abandoning "${item.title}" (mandatory, max ${WORD_LIMITS.ABANDON_REASON} words).`}
        </p>

        {isAbandon && (
          <div>
            <textarea
              rows={3}
              required
              value={reason}
              onChange={(e) =>
                setReason(enforceWordLimitText(e.target.value, WORD_LIMITS.ABANDON_REASON))
              }
              placeholder="Reason for abandonment..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
            <div className="text-[11px] text-slate-400 text-right mt-0.5">
              {words}/{WORD_LIMITS.ABANDON_REASON} words
            </div>
          </div>
        )}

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
            disabled={submitting || (isAbandon && !reason.trim())}
            className={`px-4 py-2 rounded-xl text-white text-xs font-bold disabled:opacity-50 ${
              isAbandon
                ? 'bg-rose-600 hover:bg-rose-700'
                : action === 'Completed'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-amber-500 hover:bg-amber-600'
            }`}
          >
            {submitting ? 'Updating...' : `Confirm ${action}`}
          </button>
        </div>
      </form>
    </div>
  );
};

interface ConvertToProjectModalProps {
  item: PortalItem;
  onClose: () => void;
  onConfirm: (itemId: string) => Promise<void>;
}

export const ConvertToProjectModal: React.FC<ConvertToProjectModalProps> = ({
  item,
  onClose,
  onConfirm,
}) => {
  const [converting, setConverting] = useState(false);

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-base font-extrabold text-slate-900">Convert Task to Project</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold"
          >
            ✕
          </button>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          Convert <span className="font-bold text-slate-900">"{item.title}"</span> from a Task into a
          full Project? All existing descriptions, supporting documents, updates, and audit history
          will be preserved, and Project Tasks + Timeline tracking will be unlocked.
        </p>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={converting}
            onClick={async () => {
              setConverting(true);
              try {
                await onConfirm(item.id);
                onClose();
              } finally {
                setConverting(false);
              }
            }}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50"
          >
            {converting ? 'Converting...' : 'Confirm Conversion'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface ConfirmModalProps {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  title,
  message,
  confirmLabel = 'Confirm',
  danger = false,
  onClose,
  onConfirm,
}) => {
  const [busy, setBusy] = useState(false);

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-base font-extrabold text-slate-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold"
          >
            ✕
          </button>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">{message}</p>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
                onClose();
              } finally {
                setBusy(false);
              }
            }}
            className={`px-4 py-2 rounded-xl text-white text-xs font-bold disabled:opacity-50 ${
              danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-indigo-600 hover:bg-indigo-700'
            }`}
          >
            {busy ? 'Working...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

interface DriveAuthModalProps {
  onClose: () => void;
  onReconnect: () => Promise<void>;
}

export const DriveAuthModal: React.FC<DriveAuthModalProps> = ({ onClose, onReconnect }) => {
  const [reconnecting, setReconnecting] = useState(false);

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-base font-extrabold text-slate-900">Google Drive Session Required</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold"
          >
            ✕
          </button>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          Your short-lived Google Drive access token is missing or has expired. Reconnect Google Drive
          with your institutional Google account to upload files, verify Shared Folders, or preview
          protected documents.
        </p>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={reconnecting}
            onClick={async () => {
              setReconnecting(true);
              try {
                await onReconnect();
                onClose();
              } finally {
                setReconnecting(false);
              }
            }}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50"
          >
            {reconnecting ? 'Connecting...' : 'Reconnect Google Drive'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface ConnectInboxModalProps {
  onClose: () => void;
  onAdd: (email: string) => Promise<void>;
}

export const ConnectInboxModal: React.FC<ConnectInboxModalProps> = ({ onClose, onAdd }) => {
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@')) return;
    setSaving(true);
    try {
      await onAdd(cleaned);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-base font-extrabold text-slate-900">Add Monitored Inbox</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold"
          >
            ✕
          </button>
        </div>
        <div className="text-xs space-y-2">
          <label className="block font-bold text-slate-700">Official Gmail / Workspace Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="e.g. director@spmniwas.in"
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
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
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50"
          >
            {saving ? 'Adding...' : 'Add Inbox'}
          </button>
        </div>
      </form>
    </div>
  );
};
