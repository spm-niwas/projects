import React, { useMemo, useState } from 'react';
import { verifyGoogleEmail } from '../../lib/api';
import {
  capitalizeWordsFirstLetter,
  formatNameFirstLettersLive,
} from '../../lib/utils';
import type { EmailTemplate, PortalItem, UserRole, WorkspaceUser } from '../../types/portal';

interface AddUserModalProps {
  defaultRole?: 'Admin' | 'User';
  lockRole?: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    name: string;
    email: string;
    role: 'Admin' | 'User';
    sendWelcome: boolean;
  }) => Promise<void>;
}

export const AddUserModal: React.FC<AddUserModalProps> = ({
  defaultRole = 'User',
  lockRole = false,
  onClose,
  onSubmit,
}) => {
  const isAddAdminMode = lockRole && defaultRole === 'Admin';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'Admin' | 'User'>(defaultRole);
  const [sendWelcome, setSendWelcome] = useState(!isAddAdminMode);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const formattedName = capitalizeWordsFirstLetter(name);
    const cleanEmail = email.trim().toLowerCase();
    if (!formattedName || !cleanEmail) return;

    setErrorMsg(null);
    setSaving(true);
    try {
      if (isAddAdminMode) {
        const check = await verifyGoogleEmail(cleanEmail);
        if (!check.valid) {
          setErrorMsg(
            check.reason ||
              'Only @gmail.com, @googlemail.com, or Google Workspace custom domain emails are allowed.'
          );
          return;
        }
      }

      await onSubmit({
        name: formattedName,
        email: cleanEmail,
        role: isAddAdminMode ? 'Admin' : role,
        sendWelcome: isAddAdminMode ? false : sendWelcome,
      });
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
          <h2 className="text-base font-extrabold text-slate-900">
            {isAddAdminMode ? 'Add Admin' : 'Add Workspace User'}
          </h2>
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
            <label className="block font-bold text-slate-700 mb-1">Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => {
                setErrorMsg(null);
                setName(formatNameFirstLettersLive(e.target.value));
              }}
              placeholder="e.g. Dr. Rajesh Kumar"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              {isAddAdminMode ? 'Email *' : 'Google Account Email *'}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => {
                setErrorMsg(null);
                setEmail(e.target.value);
              }}
              placeholder={isAddAdminMode ? 'admin@gmail.com or admin@spmniwas.in' : 'officer@spmniwas.in'}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {isAddAdminMode && (
              <p className="mt-1 text-[11px] text-slate-500">
                Gmail, Googlemail, or Google custom domain mail only.
              </p>
            )}
          </div>

          {!isAddAdminMode && (
            <>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Permission Role *</label>
                <select
                  value={role}
                  disabled={lockRole}
                  onChange={(e) => setRole(e.target.value as 'Admin' | 'User')}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-70"
                >
                  <option value="User">User (Standard Member)</option>
                  <option value="Admin">Admin</option>
                </select>
              </div>
              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendWelcome}
                  onChange={(e) => setSendWelcome(e.target.checked)}
                  className="rounded text-indigo-600"
                />
                <span className="font-semibold text-slate-700">
                  Automatically dispatch Welcome Email via Apps Script
                </span>
              </label>
            </>
          )}

          {errorMsg && (
            <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
              {errorMsg}
            </div>
          )}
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
            {saving
              ? isAddAdminMode
                ? 'Verifying...'
                : 'Adding...'
              : isAddAdminMode
              ? 'Add Admin'
              : 'Add User'}
          </button>
        </div>
      </form>
    </div>
  );
};

interface EditUserModalProps {
  user: WorkspaceUser;
  onClose: () => void;
  onConfirmSave: (
    user: WorkspaceUser,
    next: { name: string; email: string; role: 'Admin' | 'User' }
  ) => Promise<void>;
}

export const EditUserModal: React.FC<EditUserModalProps> = ({
  user,
  onClose,
  onConfirmSave,
}) => {
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [role, setRole] = useState<'Admin' | 'User'>(
    user.role === 'Admin' ? 'Admin' : 'User'
  );
  const [step, setStep] = useState<'edit' | 'confirm'>('edit');
  const [saving, setSaving] = useState(false);

  const handleConfirm = async () => {
    setSaving(true);
    try {
      await onConfirmSave(user, {
        name: capitalizeWordsFirstLetter(name),
        email: email.trim().toLowerCase(),
        role,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-base font-extrabold text-slate-900">
            {step === 'edit' ? 'Edit User Details' : 'Confirm User Update'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold"
          >
            ✕
          </button>
        </div>

        {step === 'edit' ? (
          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(formatNameFirstLettersLive(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Google Email *</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Permission Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as 'Admin' | 'User')}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="User">User</option>
                <option value="Admin">Admin</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!name.trim() || !email.trim()}
                onClick={() => setStep('confirm')}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold disabled:opacity-50"
              >
                Review Changes
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 text-xs">
            <p className="text-slate-600 leading-relaxed">
              Save updated details for <span className="font-bold text-slate-900">{name}</span> (
              <span className="font-mono">{email}</span>) with{' '}
              <span className="font-bold text-indigo-700">{role}</span> permissions?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setStep('edit')}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
              >
                Back
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleConfirm()}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Confirm & Save'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface ReassignAndDeleteUserModalProps {
  targetUser: WorkspaceUser;
  allUsers: WorkspaceUser[];
  items: PortalItem[];
  onClose: () => void;
  onConfirmDelete: (targetUser: WorkspaceUser, replacementUserId: string) => Promise<void>;
}

export const ReassignAndDeleteUserModal: React.FC<ReassignAndDeleteUserModalProps> = ({
  targetUser,
  allUsers,
  items,
  onClose,
  onConfirmDelete,
}) => {
  const otherUsers = useMemo(
    () => allUsers.filter((u) => u.id !== targetUser.id),
    [allUsers, targetUser.id]
  );

  const affectedItemsCount = useMemo(
    () =>
      items.filter(
        (it) =>
          it.nodalId === targetUser.id ||
          it.reportingUserId === targetUser.id ||
          (it.memberIds || []).includes(targetUser.id)
      ).length,
    [items, targetUser.id]
  );

  const [replacementId, setReplacementId] = useState(otherUsers[0]?.id || '');
  const [confirmStep, setConfirmStep] = useState(false);
  const [deleting, setDeleting] = useState(false);

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-base font-extrabold text-slate-900">
            {confirmStep ? 'Confirm Permanent Removal' : 'Remove Workspace User'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold"
          >
            ✕
          </button>
        </div>

        {!confirmStep ? (
          <div className="space-y-3 text-xs">
            <p className="text-slate-600 leading-relaxed">
              Removing <span className="font-bold text-slate-900">{targetUser.name}</span> (
              <span className="font-mono">{targetUser.email}</span>) revokes portal login access and
              dispatches an automated removal notification email.
            </p>
            {affectedItemsCount > 0 && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-2">
                <div className="font-bold text-amber-900">
                  {affectedItemsCount} item(s) reference this user. Select replacement officer:
                </div>
                <select
                  value={replacementId}
                  onChange={(e) => setReplacementId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-amber-300 font-semibold text-slate-800"
                >
                  {otherUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.role})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => setConfirmStep(true)}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold"
              >
                Continue
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 text-xs">
            <p className="text-slate-600 leading-relaxed">
              Are you sure you want to permanently remove{' '}
              <span className="font-bold text-slate-900">{targetUser.name}</span>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmStep(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
              >
                Back
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={async () => {
                  setDeleting(true);
                  try {
                    await onConfirmDelete(targetUser, replacementId);
                    onClose();
                  } finally {
                    setDeleting(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold disabled:opacity-50"
              >
                {deleting ? 'Removing...' : 'Confirm Remove User'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface WelcomeEmailModalProps {
  user: WorkspaceUser;
  template: EmailTemplate | undefined;
  onClose: () => void;
  onSend: (to: string, subject: string, body: string) => Promise<void>;
  onShowToast: (msg: string, variant?: 'info' | 'success' | 'error') => void;
}

export const WelcomeEmailModal: React.FC<WelcomeEmailModalProps> = ({
  user,
  template,
  onClose,
  onSend,
  onShowToast,
}) => {
  const loginUrl = window.location.origin;
  const interpolate = (txt: string) =>
    txt
      .replace(/\{\{name\}\}/g, user.name)
      .replace(/\{\{email\}\}/g, user.email)
      .replace(/\{\{role\}\}/g, user.role)
      .replace(/\{\{loginUrl\}\}/g, loginUrl);

  const [subject, setSubject] = useState(
    interpolate(template?.subject || 'Welcome to SPM-NIWAS Task & Project Management Portal')
  );
  const [body, setBody] = useState(
    interpolate(
      template?.body ||
        `Dear ${user.name},\n\nYou have been added to SPM-NIWAS Portal (${loginUrl}) with ${user.role} access.\n\nRegards,\nSPM-NIWAS Coordination Desk`
    )
  );
  const [sending, setSending] = useState(false);

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-lg p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">Welcome Email Preview</h2>
            <p className="text-xs text-slate-500 font-mono">To: {user.email}</p>
          </div>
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
            <label className="block font-bold text-slate-700 mb-1">Subject</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-semibold"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Message Body</label>
            <textarea
              rows={8}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs leading-relaxed"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
              onShowToast('Email content copied to clipboard.', 'success');
            }}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
          >
            Copy to Clipboard
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
            >
              Close
            </button>
            <button
              type="button"
              disabled={sending}
              onClick={async () => {
                setSending(true);
                try {
                  await onSend(user.email, subject, body);
                  onClose();
                } finally {
                  setSending(false);
                }
              }}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50"
            >
              {sending ? 'Sending...' : 'Send via Email Engine'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
