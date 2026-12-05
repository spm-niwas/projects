import React, { useEffect, useMemo, useRef, useState } from 'react';
import mammoth from 'mammoth';
import {
  DriveAuthRequiredError,
  fetchDriveFileArrayBuffer,
  uploadFileToSharedDrive,
} from '../../lib/drive';
import {
  capitalizeFirstLetter,
  countWords,
  enforceWordLimitText,
  extractGoogleDriveFileId,
  formatDateDDMMYY,
  formatRelativeDueLabel,
  formatTodayISO,
  generateId,
  sanitizeDocxHtml,
  sanitizeRichHtml,
  stripHtmlTagsToPlainText,
} from '../../lib/utils';
import {
  ITEM_LIMITS,
  WORD_LIMITS,
  type DirectoryMember,
  type DriveConfig,
  type PortalDocument,
  type PortalItem,
  type ProjectSubTask,
  type UserRole,
} from '../../types/portal';
import { StatusBadge, TypeBadge } from '../Badges';
import { SettingsGearMenu } from '../SettingsGearMenu';

interface Props {
  item: PortalItem;
  members: DirectoryMember[];
  driveConfig: DriveConfig | null;
  currentUserId: string;
  currentUserName: string;
  currentUserEmail: string;
  currentUserRole: UserRole;
  photoURL?: string;
  onBack: () => void;
  onBackToDashboard: () => void;
  onBackToList: () => void;
  onOpenFullCalendar: () => void;
  onReconnectDrive: () => Promise<void>;
  onDriveAuthRequired: () => void;
  onSignOut: () => void;
  onUpdateTitle: (itemId: string, nextTitle: string) => Promise<void>;
  onUpdateDescription: (itemId: string, nextHtml: string) => Promise<void>;
  onOpenDeadlineModal: (itemId: string) => void;
  onRequestSaveManagement: (
    itemId: string,
    nodalId: string,
    reportingUserId: string,
    memberIds: string[]
  ) => void;
  onAddDocument: (itemId: string, docItem: PortalDocument) => Promise<void>;
  onRequestDeleteDocument: (itemId: string, docItem: PortalDocument) => void;
  onAddUpdate: (itemId: string, text: string) => Promise<void>;
  onAddSubTask: (itemId: string, subTask: ProjectSubTask) => Promise<void>;
  onToggleSubTask: (itemId: string, subTaskId: string) => Promise<void>;
  onDeleteSubTask: (itemId: string, subTaskId: string) => Promise<void>;
  onOpenTimeline: () => void;
  onOpenLifecycleAction: (itemId: string, action: 'Completed' | 'Abandoned' | 'Reopen') => void;
  onOpenConvertToProject: (itemId: string) => void;
  onShowToast: (message: string, variant?: 'info' | 'success' | 'error') => void;
}

interface PreviewState {
  doc: PortalDocument;
  loading: boolean;
  error: string | null;
  kind: 'pdf-blob' | 'image-blob' | 'docx-html' | 'drive-iframe' | 'external';
  blobUrl?: string;
  docxHtml?: string;
  iframeUrl?: string;
}

export const ItemDetailsView: React.FC<Props> = ({
  item,
  members,
  driveConfig,
  currentUserEmail,
  currentUserName,
  currentUserRole,
  photoURL,
  onBack,
  onBackToDashboard,
  onBackToList,
  onOpenFullCalendar,
  onReconnectDrive,
  onDriveAuthRequired,
  onSignOut,
  onUpdateTitle,
  onUpdateDescription,
  onOpenDeadlineModal,
  onRequestSaveManagement,
  onAddDocument,
  onRequestDeleteDocument,
  onAddUpdate,
  onAddSubTask,
  onToggleSubTask,
  onDeleteSubTask,
  onOpenTimeline,
  onOpenLifecycleAction,
  onOpenConvertToProject,
  onShowToast,
}) => {
  const isActive = item.status === 'Active';
  const isProject = item.type === 'Project';
  const canAdminAction = currentUserRole === 'Admin' || currentUserRole === 'Super Admin';
  const maxDocs = isProject ? ITEM_LIMITS.PROJECT_DOCS : ITEM_LIMITS.TASK_DOCS;
  const maxUpdates = isProject ? ITEM_LIMITS.PROJECT_UPDATES : ITEM_LIMITS.TASK_UPDATES;

  const getMemberName = (id: string) =>
    members.find((m) => m.id === id)?.name || 'Unassigned';

  // Title inline editing
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(item.title);
  const [savingTitle, setSavingTitle] = useState(false);

  // Description rich-text editor
  const descEditorRef = useRef<HTMLDivElement>(null);
  const [descHtml, setDescHtml] = useState(sanitizeRichHtml(item.description || ''));
  const [descDirty, setDescDirty] = useState(false);
  const [savingDesc, setSavingDesc] = useState(false);

  // Inline Management editing
  const [editingMgmt, setEditingMgmt] = useState(false);
  const [nodalDraft, setNodalDraft] = useState(item.nodalId);
  const [reportingDraft, setReportingDraft] = useState(item.reportingUserId);
  const [memberIdsDraft, setMemberIdsDraft] = useState<string[]>(item.memberIds || []);

  // Documents
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [urlNameInput, setUrlNameInput] = useState('');
  const [urlLinkInput, setUrlLinkInput] = useState('');
  const [addingUrl, setAddingUrl] = useState(false);
  const [preview, setPreview] = useState<PreviewState | null>(null);

  // Progress Updates
  const [updateDraft, setUpdateDraft] = useState('');
  const [savingUpdate, setSavingUpdate] = useState(false);

  // Project Sub-tasks inline entry
  const [subTaskName, setSubTaskName] = useState('');
  const [subTaskAssignee, setSubTaskAssignee] = useState(item.nodalId || '');
  const [subTaskDue, setSubTaskDue] = useState('');
  const [addingSubTask, setAddingSubTask] = useState(false);

  // Sync local state when item changes
  useEffect(() => {
    setEditingTitle(false);
    setTitleDraft(item.title);
    const clean = sanitizeRichHtml(item.description || '');
    setDescHtml(clean);
    setDescDirty(false);
    if (descEditorRef.current) {
      descEditorRef.current.innerHTML = clean;
    }
    setEditingMgmt(false);
    setNodalDraft(item.nodalId);
    setReportingDraft(item.reportingUserId);
    setMemberIdsDraft(item.memberIds || []);
    setSubTaskAssignee(item.nodalId || members[0]?.id || '');
    setPreview((prev) => {
      if (prev?.blobUrl) URL.revokeObjectURL(prev.blobUrl);
      return null;
    });
  }, [item.id]);

  useEffect(() => {
    if (!descDirty && descEditorRef.current) {
      const clean = sanitizeRichHtml(item.description || '');
      if (descEditorRef.current.innerHTML !== clean) {
        descEditorRef.current.innerHTML = clean;
      }
      setDescHtml(clean);
    }
  }, [item.description, descDirty]);

  useEffect(() => {
    return () => {
      if (preview?.blobUrl) {
        URL.revokeObjectURL(preview.blobUrl);
      }
    };
  }, [preview?.blobUrl]);

  const descWordCount = useMemo(
    () => countWords(stripHtmlTagsToPlainText(descHtml)),
    [descHtml]
  );
  const descWordsRemaining = Math.max(0, WORD_LIMITS.DESCRIPTION - descWordCount);

  const updateWordCount = useMemo(() => countWords(updateDraft), [updateDraft]);
  const updateWordsRemaining = Math.max(0, WORD_LIMITS.UPDATE - updateWordCount);

  const subTaskWordCount = useMemo(() => countWords(subTaskName), [subTaskName]);

  const handleSaveTitle = async () => {
    const trimmed = capitalizeFirstLetter(titleDraft.trim());
    if (!trimmed) {
      onShowToast('Title cannot be empty.', 'error');
      return;
    }
    if (trimmed === item.title) {
      setEditingTitle(false);
      return;
    }
    setSavingTitle(true);
    try {
      await onUpdateTitle(item.id, trimmed);
      setEditingTitle(false);
    } finally {
      setSavingTitle(false);
    }
  };

  const handleExecCommand = (cmd: 'bold' | 'insertOrderedList') => {
    if (!isActive || !descEditorRef.current) return;
    descEditorRef.current.focus();
    document.execCommand(cmd, false);
    const sanitized = sanitizeRichHtml(descEditorRef.current.innerHTML);
    setDescHtml(sanitized);
    setDescDirty(true);
  };

  const handleDescInput = () => {
    if (!descEditorRef.current) return;
    const rawHtml = descEditorRef.current.innerHTML;
    const plain = stripHtmlTagsToPlainText(rawHtml);
    if (countWords(plain) > WORD_LIMITS.DESCRIPTION) {
      const truncated = enforceWordLimitText(plain, WORD_LIMITS.DESCRIPTION);
      descEditorRef.current.innerText = truncated;
      setDescHtml(sanitizeRichHtml(descEditorRef.current.innerHTML));
      onShowToast(`Description is limited to ${WORD_LIMITS.DESCRIPTION} words.`, 'info');
    } else {
      setDescHtml(sanitizeRichHtml(rawHtml));
    }
    setDescDirty(true);
  };

  const handleSaveDescription = async () => {
    if (!descDirty || !isActive) return;
    const cleanHtml = sanitizeRichHtml(descEditorRef.current?.innerHTML || descHtml);
    if (countWords(stripHtmlTagsToPlainText(cleanHtml)) > WORD_LIMITS.DESCRIPTION) {
      onShowToast(`Description cannot exceed ${WORD_LIMITS.DESCRIPTION} words.`, 'error');
      return;
    }
    setSavingDesc(true);
    try {
      await onUpdateDescription(item.id, cleanHtml);
      setDescDirty(false);
    } finally {
      setSavingDesc(false);
    }
  };

  const handleToggleMemberDraft = (memberId: string) => {
    setMemberIdsDraft((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    );
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if ((item.documents || []).length >= maxDocs) {
      onShowToast(`Maximum ${maxDocs} documents allowed per ${item.type}.`, 'error');
      return;
    }

    const allowedExtensions = ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png'];
    const lowerName = file.name.toLowerCase();
    if (!allowedExtensions.some((ext) => lowerName.endsWith(ext))) {
      onShowToast('Only PDF, DOC, DOCX, JPG, and PNG files are supported.', 'error');
      return;
    }

    setUploadingFile(true);
    try {
      const targetFolderId = driveConfig?.sharedFolderId || '';
      const uploaded = await uploadFileToSharedDrive(file, targetFolderId);
      const docEntry: PortalDocument = {
        id: generateId('doc'),
        name: uploaded.name,
        source: 'Drive',
        url: uploaded.webViewLink,
        driveFileId: uploaded.driveFileId,
        mimeType: uploaded.mimeType,
        sizeBytes: uploaded.sizeBytes,
        addedAt: formatTodayISO(),
        addedBy: currentUserName,
      };
      await onAddDocument(item.id, docEntry);
    } catch (err) {
      if (err instanceof DriveAuthRequiredError) {
        onDriveAuthRequired();
      } else {
        onShowToast(
          err instanceof Error ? err.message : 'Failed to upload file to Google Drive.',
          'error'
        );
      }
    } finally {
      setUploadingFile(false);
    }
  };

  const handleAddExternalUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((item.documents || []).length >= maxDocs) {
      onShowToast(`Maximum ${maxDocs} documents allowed per ${item.type}.`, 'error');
      return;
    }
    const rawUrl = urlLinkInput.trim();
    if (!/^https?:\/\//i.test(rawUrl)) {
      onShowToast('Please enter a valid http:// or https:// URL.', 'error');
      return;
    }
    const label = urlNameInput.trim() || rawUrl.replace(/^https?:\/\//i, '').slice(0, 48);
    const detectedDriveId = extractGoogleDriveFileId(rawUrl) || '';

    setAddingUrl(true);
    try {
      const docEntry: PortalDocument = {
        id: generateId('doc'),
        name: label,
        source: 'URL',
        url: rawUrl,
        driveFileId: detectedDriveId,
        mimeType: '',
        sizeBytes: 0,
        addedAt: formatTodayISO(),
        addedBy: currentUserName,
      };
      await onAddDocument(item.id, docEntry);
      setUrlNameInput('');
      setUrlLinkInput('');
    } finally {
      setAddingUrl(false);
    }
  };

  const handlePreviewDoc = async (docItem: PortalDocument) => {
    if (preview?.blobUrl) {
      URL.revokeObjectURL(preview.blobUrl);
    }

    const lowerName = docItem.name.toLowerCase();
    const mime = (docItem.mimeType || '').toLowerCase();
    const driveId = docItem.driveFileId || extractGoogleDriveFileId(docItem.url) || '';

    const isPdf = mime.includes('pdf') || lowerName.endsWith('.pdf');
    const isImage =
      mime.startsWith('image/') ||
      lowerName.endsWith('.jpg') ||
      lowerName.endsWith('.jpeg') ||
      lowerName.endsWith('.png');
    const isDocx =
      mime.includes('wordprocessingml') || lowerName.endsWith('.docx');

    if (docItem.source === 'Drive' && driveId && (isPdf || isImage || isDocx)) {
      setPreview({
        doc: docItem,
        loading: true,
        error: null,
        kind: isPdf ? 'pdf-blob' : isImage ? 'image-blob' : 'docx-html',
      });
      try {
        const buffer = await fetchDriveFileArrayBuffer(driveId);
        if (isPdf) {
          const blob = new Blob([buffer], { type: 'application/pdf' });
          const blobUrl = URL.createObjectURL(blob);
          setPreview({
            doc: docItem,
            loading: false,
            error: null,
            kind: 'pdf-blob',
            blobUrl,
          });
        } else if (isImage) {
          const blob = new Blob([buffer], { type: docItem.mimeType || 'image/png' });
          const blobUrl = URL.createObjectURL(blob);
          setPreview({
            doc: docItem,
            loading: false,
            error: null,
            kind: 'image-blob',
            blobUrl,
          });
        } else {
          const result = await mammoth.convertToHtml({ arrayBuffer: buffer });
          const cleanHtml = sanitizeDocxHtml(result.value);
          setPreview({
            doc: docItem,
            loading: false,
            error: null,
            kind: 'docx-html',
            docxHtml: cleanHtml || '<p>Empty document.</p>',
          });
        }
      } catch (err) {
        if (err instanceof DriveAuthRequiredError) {
          setPreview({
            doc: docItem,
            loading: false,
            error: 'Google Drive session expired. Reconnect Google Drive to preview directly, or open in Drive below.',
            kind: 'drive-iframe',
            iframeUrl: `https://drive.google.com/file/d/${driveId}/preview`,
          });
        } else {
          setPreview({
            doc: docItem,
            loading: false,
            error: err instanceof Error ? err.message : 'Unable to preview document.',
            kind: 'external',
          });
        }
      }
      return;
    }

    if (driveId) {
      setPreview({
        doc: docItem,
        loading: false,
        error: null,
        kind: 'drive-iframe',
        iframeUrl: `https://drive.google.com/file/d/${driveId}/preview`,
      });
      return;
    }

    setPreview({
      doc: docItem,
      loading: false,
      error: null,
      kind: 'external',
    });
  };

  const handleSubmitUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = updateDraft.trim();
    if (!trimmed) {
      onShowToast('Please enter a progress update.', 'error');
      return;
    }
    if ((item.updates || []).length >= maxUpdates) {
      onShowToast(`Maximum ${maxUpdates} updates reached for this ${item.type}.`, 'error');
      return;
    }
    if (countWords(trimmed) > WORD_LIMITS.UPDATE) {
      onShowToast(`Updates cannot exceed ${WORD_LIMITS.UPDATE} words.`, 'error');
      return;
    }
    setSavingUpdate(true);
    try {
      await onAddUpdate(item.id, trimmed);
      setUpdateDraft('');
    } finally {
      setSavingUpdate(false);
    }
  };

  const handleCreateSubTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = capitalizeFirstLetter(subTaskName.trim());
    if (!cleanName) {
      onShowToast('Please enter a project task name.', 'error');
      return;
    }
    if (countWords(cleanName) > WORD_LIMITS.SUBTASK_NAME) {
      onShowToast(`Project task name cannot exceed ${WORD_LIMITS.SUBTASK_NAME} words.`, 'error');
      return;
    }
    if ((item.subTasks || []).length >= ITEM_LIMITS.PROJECT_SUBTASKS) {
      onShowToast(`Maximum ${ITEM_LIMITS.PROJECT_SUBTASKS} project tasks allowed.`, 'error');
      return;
    }
    setAddingSubTask(true);
    try {
      await onAddSubTask(item.id, {
        id: generateId('sub'),
        name: cleanName,
        assigneeId: subTaskAssignee || item.nodalId,
        status: 'Active',
        dueDate: subTaskDue || '',
        completedDate: '',
        createdAt: formatTodayISO(),
      });
      setSubTaskName('');
      setSubTaskDue('');
    } finally {
      setAddingSubTask(false);
    }
  };

  // Project timeline progress calculations
  const subTasks = item.subTasks || [];
  const completedSubTasks = subTasks.filter((s) => s.status === 'Completed').length;
  const elapsedStats = useMemo(() => {
    const startStr = String(item.createdDate || '').split(' ')[0];
    const endStr = String(item.dueDate || '').split(' ')[0];
    if (!startStr || !endStr) return { pct: 0, label: 'Set target deadline to track elapsed %' };
    const startMs = new Date(`${startStr}T00:00:00`).getTime();
    const endMs = new Date(`${endStr}T00:00:00`).getTime();
    if (isNaN(startMs) || isNaN(endMs) || endMs <= startMs) {
      return { pct: 100, label: 'Target reached' };
    }
    const nowMs = Date.now();
    const pct = Math.min(100, Math.max(0, Math.round(((nowMs - startMs) / (endMs - startMs)) * 100)));
    return { pct, label: `${pct}% of timeline elapsed` };
  }, [item.createdDate, item.dueDate]);

  const dueInfo = formatRelativeDueLabel(item.dueDate, item.status);
  const chronologicalUpdates = [...(item.updates || [])].reverse();

  return (
    <section className="space-y-4">
      {/* Breadcrumb Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-500 min-w-0">
          <button type="button" onClick={onBackToDashboard} className="hover:text-indigo-600">
            Dashboard
          </button>
          <span>/</span>
          <button type="button" onClick={onBackToList} className="hover:text-indigo-600">
            {isProject ? 'Projects' : 'Tasks'}
          </button>
          <span>/</span>
          <span className="text-slate-900 font-bold truncate max-w-[180px] sm:max-w-md">
            {item.title}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
          >
            ← Back
          </button>
          <SettingsGearMenu
            compact
            userName={currentUserName}
            userEmail={currentUserEmail}
            userRole={currentUserRole}
            photoURL={photoURL}
            onOpenFullCalendar={onOpenFullCalendar}
            onReconnectDrive={onReconnectDrive}
            onSignOut={onSignOut}
          />
        </div>
      </div>

      {/* Main 30 / 70 Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN (30% -> 4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Core Identity & Description Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <StatusBadge status={item.status} />
                <TypeBadge type={item.type} />
              </div>
              <span className={`text-xs font-bold ${dueInfo.cls}`}>{dueInfo.text}</span>
            </div>

            {item.status === 'Abandoned' && item.abandonReason && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800">
                <span className="font-extrabold uppercase tracking-wider text-[10px] block text-rose-600 mb-0.5">
                  Abandonment Reason
                </span>
                {item.abandonReason}
              </div>
            )}

            {/* Inline Title Editor */}
            <div>
              {editingTitle ? (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={titleDraft}
                    onChange={(e) => setTitleDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleSaveTitle();
                      } else if (e.key === 'Escape') {
                        setEditingTitle(false);
                        setTitleDraft(item.title);
                      }
                    }}
                    className="w-full px-3 py-2 text-sm font-bold bg-slate-50 border border-indigo-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    autoFocus
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={savingTitle}
                      onClick={() => void handleSaveTitle()}
                      className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50"
                    >
                      {savingTitle ? 'Saving...' : 'Save'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTitle(false);
                        setTitleDraft(item.title);
                      }}
                      className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug break-words">
                    {item.title}
                  </h2>
                  {isActive && (
                    <button
                      type="button"
                      onClick={() => {
                        setTitleDraft(item.title);
                        setEditingTitle(true);
                      }}
                      title="Edit title"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 flex-shrink-0 transition-colors"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                        />
                      </svg>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* 3-Column Metadata Grid */}
            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 text-xs">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Created by
                </div>
                <div className="font-bold text-slate-800 truncate mt-0.5">
                  {item.createdByName || 'Director'}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Created
                </div>
                <div className="font-bold text-slate-800 mt-0.5">
                  {formatDateDDMMYY(item.createdDate) || '—'}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Deadline
                </div>
                <button
                  type="button"
                  disabled={!isActive}
                  onClick={() => isActive && onOpenDeadlineModal(item.id)}
                  className={`mt-0.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold border transition-colors ${
                    isActive
                      ? 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200 cursor-pointer'
                      : 'bg-slate-50 text-slate-600 border-slate-200 cursor-default'
                  }`}
                >
                  <span>{item.dueDate ? formatDateDDMMYY(item.dueDate) : 'Set date'}</span>
                  {isActive && (
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                      />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Rich-Text Description Editor */}
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Description
                </span>
                <div className="flex items-center gap-1.5">
                  {isActive && (
                    <>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleExecCommand('bold');
                        }}
                        title="Bold"
                        className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold"
                      >
                        B
                      </button>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleExecCommand('insertOrderedList');
                        }}
                        title="Numbered List"
                        className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                      >
                        1. List
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div
                id="task-inline-description-input"
                ref={descEditorRef}
                contentEditable={isActive}
                suppressContentEditableWarning
                onInput={handleDescInput}
                onBlur={() => {
                  if (descDirty && isActive) {
                    void handleSaveDescription();
                  }
                }}
                data-placeholder="Enter concise scope or description (max 50 words)..."
                className={`task-rich-desc min-h-[96px] rounded-xl border p-3 text-xs leading-relaxed text-slate-700 focus:outline-none ${
                  isActive
                    ? 'bg-slate-50 border-slate-200 focus:border-indigo-400 focus:bg-white'
                    : 'bg-slate-50/60 border-slate-100'
                }`}
              />

              <div className="flex items-center justify-between text-[11px]">
                <span
                  className={
                    descWordsRemaining <= 5 ? 'font-bold text-amber-600' : 'text-slate-400'
                  }
                >
                  {descWordsRemaining} words remaining (max {WORD_LIMITS.DESCRIPTION})
                </span>
                {descDirty && isActive && (
                  <button
                    type="button"
                    disabled={savingDesc}
                    onClick={() => void handleSaveDescription()}
                    className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] disabled:opacity-50"
                  >
                    {savingDesc ? 'Saving...' : 'Save Description'}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Project / Task Management Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                {isProject ? 'Project Management' : 'Task Management'}
              </h3>
              {isActive && !editingMgmt && (
                <button
                  type="button"
                  onClick={() => {
                    setNodalDraft(item.nodalId);
                    setReportingDraft(item.reportingUserId);
                    setMemberIdsDraft(item.memberIds || []);
                    setEditingMgmt(true);
                  }}
                  className="text-xs font-bold text-indigo-600 hover:text-indigo-800"
                >
                  Edit
                </button>
              )}
            </div>

            {!editingMgmt ? (
              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 font-semibold">Nodal Officer</span>
                  <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 font-bold border border-indigo-200">
                    {getMemberName(item.nodalId)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 font-semibold">Reporting Officer</span>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 font-bold border border-amber-200">
                    {item.reportingUserId ? getMemberName(item.reportingUserId) : 'Unassigned'}
                  </span>
                </div>
                <div className="pt-1">
                  <div className="text-slate-500 font-semibold mb-1.5">Team Members</div>
                  {(item.memberIds || []).length === 0 ? (
                    <span className="text-slate-400 italic">No additional members assigned</span>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {(item.memberIds || []).map((mid) => (
                        <span
                          key={mid}
                          className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold text-[11px]"
                        >
                          {getMemberName(mid)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Nodal Officer
                  </label>
                  <select
                    value={nodalDraft}
                    onChange={(e) => setNodalDraft(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Reporting Officer
                  </label>
                  <select
                    value={reportingDraft}
                    onChange={(e) => setReportingDraft(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">— None —</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Team Members
                  </label>
                  <div className="max-h-32 overflow-y-auto custom-scrollbar space-y-1 p-2 rounded-xl bg-slate-50 border border-slate-200">
                    {members.map((m) => (
                      <label
                        key={m.id}
                        className="flex items-center gap-2 py-1 px-1.5 rounded hover:bg-white cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={memberIdsDraft.includes(m.id)}
                          onChange={() => handleToggleMemberDraft(m.id)}
                          className="rounded text-indigo-600"
                        />
                        <span className="font-medium text-slate-700 truncate">{m.name}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingMgmt(false);
                      onRequestSaveManagement(
                        item.id,
                        nodalDraft,
                        reportingDraft,
                        memberIdsDraft
                      );
                    }}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
                  >
                    Save Roles
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingMgmt(false)}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Supporting Documents Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Supporting Documents ({(item.documents || []).length}/{maxDocs})
                </h3>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Drive Folder:{' '}
                  <span className="font-semibold text-slate-600">
                    {driveConfig?.sharedFolderName ||
                      (driveConfig?.sharedFolderId
                        ? driveConfig.sharedFolderId
                        : 'My Drive (configure Shared Folder in Email & AI Inbox)')}
                  </span>
                </div>
              </div>

              {isActive && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                    onChange={(e) => void handleFileUpload(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingFile || (item.documents || []).length >= maxDocs}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold disabled:opacity-50 whitespace-nowrap"
                  >
                    {uploadingFile ? 'Uploading...' : '+ Upload File'}
                  </button>
                </>
              )}
            </div>

            {isActive && (
              <form onSubmit={(e) => void handleAddExternalUrl(e)} className="space-y-2 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={urlNameInput}
                    onChange={(e) => setUrlNameInput(e.target.value)}
                    placeholder="Document title (optional)"
                    className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="url"
                      value={urlLinkInput}
                      onChange={(e) => setUrlLinkInput(e.target.value)}
                      placeholder="https://drive.google.com/..."
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      type="submit"
                      disabled={addingUrl || !urlLinkInput.trim()}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold disabled:opacity-40 whitespace-nowrap"
                    >
                      Add URL
                    </button>
                  </div>
                </div>
              </form>
            )}

            <div className="space-y-2 max-h-64 overflow-y-auto custom-scrollbar">
              {(item.documents || []).length === 0 ? (
                <div className="text-xs text-slate-400 italic py-2 text-center">
                  No supporting documents attached yet.
                </div>
              ) : (
                (item.documents || []).map((docItem) => {
                  const isPreviewing = preview?.doc.id === docItem.id;
                  return (
                    <div
                      key={docItem.id}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs transition-colors ${
                        isPreviewing
                          ? 'bg-indigo-50 border-indigo-300'
                          : 'bg-slate-50/70 border-slate-200 hover:bg-slate-100/70'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void handlePreviewDoc(docItem)}
                        className="flex-1 min-w-0 text-left"
                      >
                        <div className="font-bold text-slate-800 truncate hover:text-indigo-700">
                          {docItem.name}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {docItem.source} • Added {formatDateDDMMYY(docItem.addedAt)} by{' '}
                          {docItem.addedBy}
                        </div>
                      </button>

                      <div className="flex items-center gap-1 flex-shrink-0">
                        <a
                          href={docItem.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Open in new tab"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-white"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                            />
                          </svg>
                        </a>
                        {isActive && (
                          <button
                            type="button"
                            onClick={() => onRequestDeleteDocument(item.id, docItem)}
                            title="Delete document"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                              />
                            </svg>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (70% -> 8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          {/* Project-Only: Timelines Card & Sub-Tasks Table */}
          {isProject && (
            <>
              <div
                role="button"
                tabIndex={0}
                onClick={onOpenTimeline}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenTimeline();
                  }
                }}
                className="bg-white hover:bg-indigo-50/40 rounded-2xl border border-slate-200 hover:border-indigo-300 p-5 cursor-pointer transition-all space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      Timelines
                    </h3>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Click to open chronological milestone spine & third-party activities
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold border border-indigo-200">
                    Open Timeline →
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3 text-xs pt-1">
                  <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Start Date</div>
                    <div className="font-extrabold text-slate-900 mt-0.5">
                      {formatDateDDMMYY(item.createdDate) || '—'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Target Date</div>
                    <div className="font-extrabold text-slate-900 mt-0.5">
                      {item.dueDate ? formatDateDDMMYY(item.dueDate) : 'Not set'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Task Milestones</div>
                    <div className="font-extrabold text-slate-900 mt-0.5">
                      {completedSubTasks} / {subTasks.length} Completed
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-semibold text-slate-500">
                    <span>Days Elapsed</span>
                    <span>{elapsedStats.label}</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 rounded-full transition-all"
                      style={{ width: `${elapsedStats.pct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Project Tasks Table */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Project Tasks ({subTasks.length}/{ITEM_LIMITS.PROJECT_SUBTASKS})
                  </h3>
                </div>

                {isActive && (
                  <form
                    onSubmit={(e) => void handleCreateSubTask(e)}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-slate-50 p-3 rounded-xl border border-slate-200"
                  >
                    <div className="sm:col-span-5">
                      <input
                        type="text"
                        value={subTaskName}
                        onChange={(e) =>
                          setSubTaskName(
                            enforceWordLimitText(e.target.value, WORD_LIMITS.SUBTASK_NAME)
                          )
                        }
                        placeholder="Task name (max 10 words)..."
                        className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {subTaskWordCount}/{WORD_LIMITS.SUBTASK_NAME} words
                      </div>
                    </div>
                    <div className="sm:col-span-3">
                      <select
                        value={subTaskAssignee}
                        onChange={(e) => setSubTaskAssignee(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        {members.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        type="date"
                        value={subTaskDue}
                        onChange={(e) => setSubTaskDue(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <button
                        type="submit"
                        disabled={addingSubTask || !subTaskName.trim()}
                        className="w-full py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-40"
                      >
                        + Add
                      </button>
                    </div>
                  </form>
                )}

                {subTasks.length === 0 ? (
                  <div className="text-xs text-slate-400 italic py-4 text-center">
                    No project tasks added yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          <th className="py-2 pr-2 w-8">Done</th>
                          <th className="py-2 pr-3">Task Name</th>
                          <th className="py-2 pr-3">Assignee</th>
                          <th className="py-2 pr-3">Due Date</th>
                          <th className="py-2 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {subTasks.map((sub) => {
                          const isDone = sub.status === 'Completed';
                          return (
                            <tr key={sub.id} className="hover:bg-slate-50/70">
                              <td className="py-2.5 pr-2">
                                <input
                                  type="checkbox"
                                  checked={isDone}
                                  disabled={!isActive}
                                  onChange={() => void onToggleSubTask(item.id, sub.id)}
                                  className="rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                                />
                              </td>
                              <td
                                className={`py-2.5 pr-3 font-semibold ${
                                  isDone ? 'line-through text-slate-400' : 'text-slate-800'
                                }`}
                              >
                                {sub.name}
                              </td>
                              <td className="py-2.5 pr-3 text-slate-600">
                                {getMemberName(sub.assigneeId)}
                              </td>
                              <td className="py-2.5 pr-3 text-slate-600 whitespace-nowrap">
                                {sub.dueDate ? formatDateDDMMYY(sub.dueDate) : '—'}
                              </td>
                              <td className="py-2.5 text-right">
                                {isActive && (
                                  <button
                                    type="button"
                                    onClick={() => void onDeleteSubTask(item.id, sub.id)}
                                    className="text-rose-500 hover:text-rose-700 font-semibold text-[11px]"
                                  >
                                    Remove
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Inline Document Preview OR Progress Updates Panel */}
          {preview ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                    Document Preview
                  </div>
                  <h3 className="text-sm font-extrabold text-slate-900 truncate">
                    {preview.doc.name}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={preview.doc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold"
                  >
                    Open in Drive / Tab
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      if (preview.blobUrl) URL.revokeObjectURL(preview.blobUrl);
                      setPreview(null);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                  >
                    ✕ Close
                  </button>
                </div>
              </div>

              {preview.loading ? (
                <div className="py-16 text-center text-xs text-slate-500">
                  Loading document preview from Google Drive...
                </div>
              ) : (
                <div className="space-y-3">
                  {preview.error && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
                      {preview.error}
                    </div>
                  )}

                  {preview.kind === 'pdf-blob' && preview.blobUrl && (
                    <iframe
                      src={preview.blobUrl}
                      title={preview.doc.name}
                      className="w-full h-[540px] rounded-xl border border-slate-200"
                    />
                  )}

                  {preview.kind === 'image-blob' && preview.blobUrl && (
                    <div className="flex justify-center bg-slate-50 rounded-xl border border-slate-200 p-4">
                      <img
                        src={preview.blobUrl}
                        alt={preview.doc.name}
                        className="max-h-[540px] object-contain rounded-lg"
                      />
                    </div>
                  )}

                  {preview.kind === 'docx-html' && preview.docxHtml && (
                    <div
                      className="docx-preview-content max-h-[540px] overflow-y-auto custom-scrollbar p-6 rounded-xl border border-slate-200 bg-white"
                      dangerouslySetInnerHTML={{ __html: preview.docxHtml }}
                    />
                  )}

                  {preview.kind === 'drive-iframe' && preview.iframeUrl && (
                    <iframe
                      src={preview.iframeUrl}
                      title={preview.doc.name}
                      className="w-full h-[540px] rounded-xl border border-slate-200"
                      allow="autoplay"
                    />
                  )}

                  {preview.kind === 'external' && (
                    <div className="py-12 text-center space-y-3 bg-slate-50 rounded-xl border border-slate-200">
                      <div className="text-xs text-slate-600">
                        External resource attached: <span className="font-bold">{preview.doc.name}</span>
                      </div>
                      <a
                        href={preview.doc.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                      >
                        Open External Resource ↗
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Progress Updates ({(item.updates || []).length}/{maxUpdates})
                </h3>
                <span className="text-[11px] text-slate-400">
                  Last changed {formatDateDDMMYY(item.lastChanged, true)}
                </span>
              </div>

              {isActive && (
                <form onSubmit={(e) => void handleSubmitUpdate(e)} className="space-y-2">
                  <textarea
                    rows={3}
                    value={updateDraft}
                    onChange={(e) =>
                      setUpdateDraft(enforceWordLimitText(e.target.value, WORD_LIMITS.UPDATE))
                    }
                    placeholder="Record progress update, milestone note, or coordination status (max 100 words)..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] ${
                        updateWordsRemaining <= 10 ? 'text-amber-600 font-bold' : 'text-slate-400'
                      }`}
                    >
                      {updateWordsRemaining} words remaining (max {WORD_LIMITS.UPDATE})
                    </span>
                    <button
                      type="submit"
                      disabled={
                        savingUpdate ||
                        !updateDraft.trim() ||
                        (item.updates || []).length >= maxUpdates
                      }
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-40 transition-colors"
                    >
                      {savingUpdate ? 'Posting...' : 'Update'}
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2.5 max-h-[420px] overflow-y-auto custom-scrollbar">
                {chronologicalUpdates.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400 italic">
                    No progress updates logged yet.
                  </div>
                ) : (
                  chronologicalUpdates.map((upd) => (
                    <div
                      key={upd.id}
                      className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-extrabold text-slate-800">{upd.by}</span>
                        <span className="text-slate-400 font-medium">
                          {formatDateDDMMYY(upd.timestamp, true)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                        {upd.text}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer Lifecycle Action Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-500">
          {isActive
            ? `Manage lifecycle status for this ${item.type.toLowerCase()}.`
            : `This ${item.type.toLowerCase()} is currently ${item.status}.`}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isActive ? (
            <>
              {!isProject && canAdminAction && (
                <button
                  type="button"
                  onClick={() => onOpenConvertToProject(item.id)}
                  className="px-4 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold transition-colors"
                >
                  Convert Task to Project
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenLifecycleAction(item.id, 'Abandoned')}
                className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors"
              >
                Abandoned
              </button>
              <button
                type="button"
                onClick={() => onOpenLifecycleAction(item.id, 'Completed')}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
              >
                Completed
              </button>
            </>
          ) : (
            canAdminAction && (
              <button
                type="button"
                onClick={() => onOpenLifecycleAction(item.id, 'Reopen')}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition-colors"
              >
                Reopen {item.type}
              </button>
            )
          )}
        </div>
      </div>
    </section>
  );
};
