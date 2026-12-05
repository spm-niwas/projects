import React, { useEffect, useMemo, useState } from 'react';
import { triageEmailWithAI } from '../../lib/api';
import { DriveAuthRequiredError, verifySharedDriveFolder } from '../../lib/drive';
import { extractGoogleDriveFolderId, formatDateDDMMYY, generateId } from '../../lib/utils';
import {
  EMAIL_TRIGGERS_CATALOG,
  type DriveConfig,
  type EmailConfig,
  type EmailLog,
  type EmailProposal,
  type EmailSubTab,
  type EmailTemplate,
} from '../../types/portal';

interface Props {
  emailConfig: EmailConfig | null;
  driveConfig: DriveConfig | null;
  emailTemplates: EmailTemplate[];
  emailLogs: EmailLog[];
  emailProposals: EmailProposal[];
  currentUserEmail: string;
  onSaveEmailConfig: (next: {
    webAppUrl: string;
    secretKey: string;
    senderName: string;
  }) => Promise<void>;
  onSaveDriveConfig: (folderId: string, folderName: string) => Promise<void>;
  onSendTestEmail: () => Promise<void>;
  onSaveEmailTemplates: (templates: EmailTemplate[]) => Promise<void>;
  onOpenConnectInboxModal: () => void;
  onRemoveConnectedInbox: (email: string) => Promise<void>;
  onSaveProposal: (proposal: Omit<EmailProposal, 'createdAt' | 'updatedAt'>) => Promise<void>;
  onImportProposalAsTask: (proposal: EmailProposal) => Promise<void>;
  onDismissProposal: (proposalId: string) => Promise<void>;
  onClearHistory: () => Promise<void>;
  onDriveAuthRequired: () => void;
  onShowToast: (message: string, variant?: 'info' | 'success' | 'error') => void;
}

export const EmailAiView: React.FC<Props> = ({
  emailConfig,
  driveConfig,
  emailTemplates,
  emailLogs,
  emailProposals,
  currentUserEmail,
  onSaveEmailConfig,
  onSaveDriveConfig,
  onSendTestEmail,
  onSaveEmailTemplates,
  onOpenConnectInboxModal,
  onRemoveConnectedInbox,
  onSaveProposal,
  onImportProposalAsTask,
  onDismissProposal,
  onClearHistory,
  onDriveAuthRequired,
  onShowToast,
}) => {
  const [subTab, setSubTab] = useState<EmailSubTab>('engine');

  // Email Engine Form
  const [webAppUrl, setWebAppUrl] = useState(emailConfig?.webAppUrl || '');
  const [secretKey, setSecretKey] = useState(emailConfig?.secretKey || '');
  const [senderName, setSenderName] = useState(emailConfig?.senderName || '');
  const [showSecret, setShowSecret] = useState(false);
  const [savingEngine, setSavingEngine] = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);

  // Google Drive Shared Folder Config
  const [folderInput, setFolderInput] = useState(driveConfig?.sharedFolderId || '');
  const [verifyingDrive, setVerifyingDrive] = useState(false);

  // AI Inbox Triage Composer
  const [triageInboxEmail, setTriageInboxEmail] = useState(currentUserEmail);
  const [triageSender, setTriageSender] = useState('');
  const [triageSubject, setTriageSubject] = useState('');
  const [triageBody, setTriageBody] = useState('');
  const [analyzingAi, setAnalyzingAi] = useState(false);

  // Email Templates Editor
  const [selectedTplId, setSelectedTplId] = useState<string>(emailTemplates[0]?.id || '');
  const [tplName, setTplName] = useState('');
  const [tplSubject, setTplSubject] = useState('');
  const [tplBody, setTplBody] = useState('');
  const [savingTpl, setSavingTpl] = useState(false);

  // History Search
  const [historySearch, setHistorySearch] = useState('');

  useEffect(() => {
    if (emailConfig) {
      setWebAppUrl(emailConfig.webAppUrl || '');
      setSecretKey(emailConfig.secretKey || '');
      setSenderName(emailConfig.senderName || '');
      if (emailConfig.connectedInboxes.length > 0 && !triageInboxEmail) {
        setTriageInboxEmail(emailConfig.connectedInboxes[0].email);
      }
    }
  }, [emailConfig]);

  useEffect(() => {
    if (driveConfig) {
      setFolderInput(driveConfig.sharedFolderId || '');
    }
  }, [driveConfig]);

  const activeTemplate = useMemo(
    () => emailTemplates.find((t) => t.id === selectedTplId) || emailTemplates[0] || null,
    [emailTemplates, selectedTplId]
  );

  useEffect(() => {
    if (activeTemplate) {
      setSelectedTplId(activeTemplate.id);
      setTplName(activeTemplate.name);
      setTplSubject(activeTemplate.subject);
      setTplBody(activeTemplate.body);
    }
  }, [activeTemplate?.id]);

  const handleSaveEngine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!webAppUrl.trim() || !secretKey.trim()) {
      onShowToast('Web App URL and Secret Key are required.', 'error');
      return;
    }
    setSavingEngine(true);
    try {
      await onSaveEmailConfig({
        webAppUrl: webAppUrl.trim(),
        secretKey: secretKey.trim(),
        senderName: senderName.trim() || 'SPM-NIWAS Coordination Desk',
      });
    } finally {
      setSavingEngine(false);
    }
  };

  const handleVerifyAndSaveFolder = async () => {
    const cleanId = extractGoogleDriveFolderId(folderInput);
    if (!cleanId) {
      onShowToast('Please enter a Google Drive Shared Folder ID or URL.', 'error');
      return;
    }
    setVerifyingDrive(true);
    try {
      const verified = await verifySharedDriveFolder(cleanId);
      await onSaveDriveConfig(verified.id, verified.name);
      setFolderInput(verified.id);
      onShowToast(`Verified Shared Folder: ${verified.name}`, 'success');
    } catch (err) {
      if (err instanceof DriveAuthRequiredError) {
        onDriveAuthRequired();
      } else {
        onShowToast(
          err instanceof Error ? err.message : 'Unable to verify Google Drive folder.',
          'error'
        );
      }
    } finally {
      setVerifyingDrive(false);
    }
  };

  const handleAnalyzeCorrespondence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!triageSubject.trim() || !triageBody.trim()) {
      onShowToast('Please provide email subject and content to analyze.', 'error');
      return;
    }
    setAnalyzingAi(true);
    try {
      const res = await triageEmailWithAI({
        sender: triageSender.trim() || 'Official Correspondence',
        subject: triageSubject.trim(),
        body: triageBody.trim(),
      });
      await onSaveProposal({
        id: generateId('prop'),
        inboxEmail: triageInboxEmail || currentUserEmail,
        sender: triageSender.trim() || 'Official Correspondence',
        subject: res.title || triageSubject.trim(),
        receivedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        proposedSummary: res.proposedSummary,
        urgency: res.urgency,
        suggestedDeadline: res.suggestedDeadline,
        status: 'Pending',
        createdBy: '',
        workspaceTag: 'spm_niwas',
      });
      setTriageSender('');
      setTriageSubject('');
      setTriageBody('');
      onShowToast('Gemini AI extracted an actionable task proposal.', 'success');
    } catch (err) {
      onShowToast(
        err instanceof Error ? err.message : 'Failed to analyze email with Gemini AI.',
        'error'
      );
    } finally {
      setAnalyzingAi(false);
    }
  };

  const handleNewTemplate = async () => {
    const newTpl: EmailTemplate = {
      id: generateId('tpl'),
      name: 'New Custom Template',
      subject: 'SPM-NIWAS Notification: {{title}}',
      body: 'Dear {{name}},\n\nPlease review {{title}} at {{loginUrl}}.\n\nRegards,\nSPM-NIWAS Coordination Desk',
      isSystem: false,
    };
    await onSaveEmailTemplates([...emailTemplates, newTpl]);
    setSelectedTplId(newTpl.id);
    setTplName(newTpl.name);
    setTplSubject(newTpl.subject);
    setTplBody(newTpl.body);
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTemplate) return;
    setSavingTpl(true);
    try {
      const updated = emailTemplates.map((t) =>
        t.id === activeTemplate.id
          ? {
              ...t,
              name: tplName.trim() || t.name,
              subject: tplSubject.trim() || t.subject,
              body: tplBody,
            }
          : t
      );
      await onSaveEmailTemplates(updated);
      onShowToast('Email template saved.', 'success');
    } finally {
      setSavingTpl(false);
    }
  };

  const handleDeleteTemplate = async () => {
    if (!activeTemplate || activeTemplate.isSystem) return;
    const remaining = emailTemplates.filter((t) => t.id !== activeTemplate.id);
    await onSaveEmailTemplates(remaining);
    if (remaining[0]) {
      setSelectedTplId(remaining[0].id);
    }
  };

  const pendingProposals = useMemo(
    () => emailProposals.filter((p) => p.status === 'Pending'),
    [emailProposals]
  );

  const filteredLogs = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return [...emailLogs]
      .filter((l) => {
        if (!q) return true;
        return `${l.to} ${l.subject} ${l.status} ${l.triggeredBy}`.toLowerCase().includes(q);
      })
      .sort((a, b) => String(b.sentAtLabel || '').localeCompare(String(a.sentAtLabel || '')));
  }, [emailLogs, historySearch]);

  const inboxes = emailConfig?.connectedInboxes || [];

  return (
    <section className="space-y-4">
      {/* Sub-Tabs Navigation */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2 flex flex-wrap items-center gap-1.5">
        {(
          [
            ['engine', 'Email Engine'],
            ['proposals', `AI Inbox (${pendingProposals.length})`],
            ['templates', 'Email Templates'],
            ['triggers', 'Email Triggers'],
            ['history', 'Email History'],
          ] as [EmailSubTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm transition-all ${
              subTab === id
                ? 'font-extrabold bg-indigo-50 text-indigo-700 border border-indigo-200'
                : 'font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 1. EMAIL ENGINE + GOOGLE DRIVE SHARED FOLDER */}
      {subTab === 'engine' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-5">
            {/* Apps Script Relay Configuration */}
            <form
              onSubmit={(e) => void handleSaveEngine(e)}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                    Google Apps Script Email Engine
                  </h2>
                  <p className="text-xs text-slate-500">
                    Transactional portal notifications dispatched securely via server proxy.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={testingEmail}
                  onClick={async () => {
                    setTestingEmail(true);
                    try {
                      await onSendTestEmail();
                    } finally {
                      setTestingEmail(false);
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold disabled:opacity-50"
                >
                  {testingEmail ? 'Sending...' : 'Send Test Email'}
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Apps Script Web App URL
                  </label>
                  <input
                    type="url"
                    value={webAppUrl}
                    onChange={(e) => setWebAppUrl(e.target.value)}
                    placeholder="https://script.google.com/macros/s/.../exec"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Shared Secret Key
                  </label>
                  <div className="flex gap-2">
                    <input
                      type={showSecret ? 'text' : 'password'}
                      value={secretKey}
                      onChange={(e) => setSecretKey(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSecret((v) => !v)}
                      className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
                    >
                      {showSecret ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Sender Display Name
                  </label>
                  <input
                    type="text"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={savingEngine}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold disabled:opacity-50"
                >
                  {savingEngine ? 'Saving...' : 'Save Configuration'}
                </button>
              </div>
            </form>

            {/* Google Drive Shared Folder Configuration */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                  Google Drive Shared Folder Storage
                </h2>
                <p className="text-xs text-slate-500">
                  All uploaded project and task supporting documents save directly into this Shared
                  Google Drive folder.
                </p>
              </div>

              <div className="space-y-2 text-xs">
                <label className="block font-bold text-slate-700">
                  Shared Folder ID or Folder URL
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={folderInput}
                    onChange={(e) => setFolderInput(e.target.value)}
                    placeholder="Paste https://drive.google.com/drive/folders/... or Folder ID"
                    className="flex-1 min-w-[220px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    disabled={verifyingDrive}
                    onClick={() => void handleVerifyAndSaveFolder()}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold disabled:opacity-50 whitespace-nowrap"
                  >
                    {verifyingDrive ? 'Verifying...' : 'Verify & Save Folder'}
                  </button>
                </div>
              </div>

              {driveConfig?.sharedFolderId ? (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-extrabold">
                      Connected Folder: {driveConfig.sharedFolderName || 'Verified Folder'}
                    </div>
                    <div className="font-mono text-[11px] text-emerald-700 mt-0.5">
                      ID: {driveConfig.sharedFolderId}
                    </div>
                  </div>
                  <a
                    href={`https://drive.google.com/drive/folders/${driveConfig.sharedFolderId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-white border border-emerald-200 text-emerald-800 font-bold hover:bg-emerald-100 whitespace-nowrap"
                  >
                    Open Folder ↗
                  </a>
                </div>
              ) : (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                  No Shared Google Drive folder configured yet. Paste a folder link shared with{' '}
                  <span className="font-mono font-bold">director@spmniwas.in</span> and click Verify
                  &amp; Save Folder.
                </div>
              )}
            </div>
          </div>

          {/* Recent Outbound Log */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-extrabold text-slate-900">Recent Outbound Log</h3>
              <button
                type="button"
                onClick={() => setSubTab('history')}
                className="text-xs font-bold text-indigo-600 hover:text-indigo-800"
              >
                View All →
              </button>
            </div>
            <div className="space-y-2 max-h-[420px] overflow-y-auto custom-scrollbar">
              {filteredLogs.slice(0, 8).length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400 italic">
                  No outbound emails logged yet.
                </div>
              ) : (
                filteredLogs.slice(0, 8).map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-800 truncate">{log.to}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          log.status === 'Dispatched'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {log.status}
                      </span>
                    </div>
                    <div className="font-semibold text-slate-700 truncate">{log.subject}</div>
                    <div className="text-[10px] text-slate-400">
                      {formatDateDDMMYY(log.sentAtLabel, true)} • {log.triggeredBy}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. AI INBOX (40 / 60 SPLIT) */}
      {subTab === 'proposals' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 40% -> 5 cols: Monitored Inboxes */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Monitored Inboxes</h3>
                <p className="text-xs text-slate-500">
                  Official correspondence addresses tracked for AI task triage.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenConnectInboxModal}
                className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
              >
                + Add
              </button>
            </div>

            {inboxes.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400 italic">
                No monitored inboxes configured. Add an institutional email address to begin.
              </div>
            ) : (
              <div className="space-y-2.5">
                {inboxes.map((box) => (
                  <div
                    key={box.email}
                    className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 truncate font-mono">{box.email}</div>
                      <div className="text-[10px] text-slate-500">
                        {box.provider} • {box.status}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onRemoveConnectedInbox(box.email)}
                      className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px]"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right 60% -> 7 cols: Analyze Correspondence with Gemini AI + Pending Proposals */}
          <div className="lg:col-span-7 space-y-4">
            <form
              onSubmit={(e) => void handleAnalyzeCorrespondence(e)}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Analyze Correspondence with Gemini AI
                  </h3>
                  <p className="text-xs text-slate-500">
                    Paste official email content to extract an actionable task proposal, urgency,
                    and suggested deadline.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Inbox Source</label>
                  <select
                    value={triageInboxEmail}
                    onChange={(e) => setTriageInboxEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value={currentUserEmail}>{currentUserEmail}</option>
                    {inboxes
                      .filter((b) => b.email !== currentUserEmail)
                      .map((b) => (
                        <option key={b.email} value={b.email}>
                          {b.email}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">From / Sender</label>
                  <input
                    type="text"
                    value={triageSender}
                    onChange={(e) => setTriageSender(e.target.value)}
                    placeholder="e.g. Ministry of Jal Shakti <desk@mowr.gov.in>"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="text-xs">
                <label className="block font-bold text-slate-700 mb-1">Email Subject</label>
                <input
                  type="text"
                  value={triageSubject}
                  onChange={(e) => setTriageSubject(e.target.value)}
                  placeholder="Subject line of incoming correspondence..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="text-xs">
                <label className="block font-bold text-slate-700 mb-1">Email Body</label>
                <textarea
                  rows={4}
                  value={triageBody}
                  onChange={(e) => setTriageBody(e.target.value)}
                  placeholder="Paste email body or official letter summary..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={analyzingAi || !triageSubject.trim() || !triageBody.trim()}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-40"
                >
                  {analyzingAi ? 'Analyzing...' : '✨ Analyze with Gemini AI'}
                </button>
              </div>
            </form>

            {/* Pending Proposals List */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900">
                Pending AI Task Proposals ({pendingProposals.length})
              </h3>
              {pendingProposals.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400 italic">
                  No pending proposals. Analyze an email above to generate a proposal.
                </div>
              ) : (
                <div className="space-y-3">
                  {pendingProposals.map((prop) => {
                    const urgCls =
                      prop.urgency === 'Urgent'
                        ? 'bg-rose-100 text-rose-800 border-rose-200'
                        : prop.urgency === 'High'
                        ? 'bg-amber-100 text-amber-800 border-amber-200'
                        : 'bg-slate-100 text-slate-700 border-slate-200';
                    return (
                      <div
                        key={prop.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${urgCls}`}>
                              {prop.urgency}
                            </span>
                            <span className="text-slate-500 font-semibold">
                              From: {prop.sender}
                            </span>
                          </div>
                          {prop.suggestedDeadline && (
                            <span className="font-bold text-indigo-700">
                              Suggested Deadline: {formatDateDDMMYY(prop.suggestedDeadline)}
                            </span>
                          )}
                        </div>
                        <div className="text-sm font-extrabold text-slate-900">{prop.subject}</div>
                        <p className="text-slate-600 leading-relaxed">{prop.proposedSummary}</p>
                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => void onDismissProposal(prop.id)}
                            className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold"
                          >
                            Dismiss
                          </button>
                          <button
                            type="button"
                            onClick={() => void onImportProposalAsTask(prop)}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                          >
                            Import as Task
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3. EMAIL TEMPLATES */}
      {subTab === 'templates' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">Templates</h3>
              <button
                type="button"
                onClick={() => void handleNewTemplate()}
                className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold"
              >
                + New Template
              </button>
            </div>
            <div className="space-y-1.5">
              {emailTemplates.map((tpl) => {
                const isSelected = activeTemplate?.id === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setSelectedTplId(tpl.id);
                      setTplName(tpl.name);
                      setTplSubject(tpl.subject);
                      setTplBody(tpl.body);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs transition-colors ${
                      isSelected
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-900 font-bold'
                        : 'bg-slate-50 border-slate-200/70 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div className="truncate">{tpl.name}</div>
                    <div className="text-[10px] text-slate-400 font-normal">
                      {tpl.isSystem ? 'System Template' : 'Custom Template'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={(e) => void handleSaveTemplate(e)}
            className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h3 className="text-sm font-extrabold text-slate-900">Edit Template</h3>
              {activeTemplate && !activeTemplate.isSystem && (
                <button
                  type="button"
                  onClick={() => void handleDeleteTemplate()}
                  className="px-3 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold"
                >
                  Delete Template
                </button>
              )}
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Template Name</label>
                <input
                  type="text"
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Subject</label>
                <input
                  type="text"
                  value={tplSubject}
                  onChange={(e) => setTplSubject(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Body</label>
                <textarea
                  rows={8}
                  value={tplBody}
                  onChange={(e) => setTplBody(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-[11px] text-slate-600">
                Available placeholders:{' '}
                <code className="font-mono text-indigo-700">{'{{name}}'}</code>,{' '}
                <code className="font-mono text-indigo-700">{'{{email}}'}</code>,{' '}
                <code className="font-mono text-indigo-700">{'{{role}}'}</code>,{' '}
                <code className="font-mono text-indigo-700">{'{{title}}'}</code>,{' '}
                <code className="font-mono text-indigo-700">{'{{loginUrl}}'}</code>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingTpl}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {savingTpl ? 'Saving...' : 'Save Template'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 4. EMAIL TRIGGERS */}
      {subTab === 'triggers' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Trigger Event</th>
                  <th className="py-3 px-4">Portal Location</th>
                  <th className="py-3 px-4">Recipient</th>
                  <th className="py-3 px-4">Mode</th>
                  <th className="py-3 px-4 text-right">Template</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {EMAIL_TRIGGERS_CATALOG.map((tr) => (
                  <tr key={tr.event} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{tr.event}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{tr.description}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 font-medium">{tr.location}</td>
                    <td className="py-3 px-4 text-slate-700 font-semibold">{tr.recipient}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {tr.mode}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {tr.templateId ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTplId(tr.templateId!);
                            setSubTab('templates');
                          }}
                          className="text-indigo-600 hover:text-indigo-800 font-bold"
                        >
                          Edit Template →
                        </button>
                      ) : (
                        <span className="text-slate-400">{tr.subjectLabel}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. EMAIL HISTORY */}
      {subTab === 'history' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder="Search recipient, subject, status..."
              className="flex-1 max-w-sm px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {emailLogs.length > 0 && (
              <button
                type="button"
                onClick={() => void onClearHistory()}
                className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold"
              >
                Clear History
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Recipient</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Triggered By</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      No email logs found.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-slate-700">{log.to}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{log.subject}</div>
                        {log.errorDetail && (
                          <div className="text-[10px] text-rose-600 mt-0.5">{log.errorDetail}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{log.triggeredBy}</td>
                      <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                        {formatDateDDMMYY(log.sentAtLabel, true)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            log.status === 'Dispatched'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {log.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
