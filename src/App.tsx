import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { LoginGate } from './components/LoginGate';
import { RoleSwitcherBar, type RoleSwitcherMode } from './components/RoleSwitcherBar';
import { Sidebar } from './components/Sidebar';
import { Toast } from './components/Toast';
import {
  ItemCreateModal,
  TaskletCreateModal,
  TimelineActivityModal,
} from './components/modals/CreateModals';
import {
  AddUserModal,
  EditUserModal,
  ReassignAndDeleteUserModal,
  WelcomeEmailModal,
} from './components/modals/UserModals';
import {
  ConfirmModal,
  ConnectInboxModal,
  ConvertToProjectModal,
  DriveAuthModal,
  LifecycleActionModal,
  TaskDeadlineModal,
} from './components/modals/WorkflowModals';
import { DashboardView } from './components/views/DashboardView';
import { EmailAiView } from './components/views/EmailAiView';
import { ItemDetailsView } from './components/views/ItemDetailsView';
import { OfficeCalendarView } from './components/views/OfficeCalendarView';
import { ProjectTimelineView } from './components/views/ProjectTimelineView';
import { ProjectsView } from './components/views/ProjectsView';
import { TaskletsView } from './components/views/TaskletsView';
import { TasksView } from './components/views/TasksView';
import { UsersView } from './components/views/UsersView';
import { dispatchAppsScriptEmailRelay } from './lib/api';
import { deleteDriveFile } from './lib/drive';
import {
  auth,
  db,
  ensureFreshWorkspaceBootstrap,
  handleFirestoreError,
  isSessionExpiredBySevenDayPolicy,
  OperationType,
  reconnectGoogleDrivePopup,
  signInWithGooglePopup,
  signOutPortal,
  testFirestoreConnection,
} from './lib/firebase';
import {
  capitalizeFirstLetter,
  emailToDocId,
  formatNowTimestamp,
  formatTodayISO,
  generateId,
  getTaskletBucket,
} from './lib/utils';
import {
  BOOTSTRAP_SUPER_ADMIN_EMAIL,
  DEFAULT_APPS_SCRIPT_CONFIG,
  INITIAL_EMAIL_TEMPLATES,
  WORKSPACE_TAG,
  type DirectoryMember,
  type DriveConfig,
  type EmailConfig,
  type EmailLog,
  type EmailProposal,
  type EmailTemplate,
  type PortalDocument,
  type PortalItem,
  type ProjectSubTask,
  type TabId,
  type UserRole,
  type WorkspaceUser,
} from './types/portal';

function PortalShell() {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [currentUser, setCurrentUser] = useState<WorkspaceUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Realtime Workspace Data
  const [items, setItems] = useState<PortalItem[]>([]);
  const [directoryMembers, setDirectoryMembers] = useState<DirectoryMember[]>([]);
  const [workspaceUsers, setWorkspaceUsers] = useState<WorkspaceUser[]>([]);
  const [emailConfig, setEmailConfig] = useState<EmailConfig | null>(null);
  const [driveConfig, setDriveConfig] = useState<DriveConfig | null>(null);
  const [emailTemplates, setEmailTemplates] = useState<EmailTemplate[]>(INITIAL_EMAIL_TEMPLATES);
  const [emailLogs, setEmailLogs] = useState<EmailLog[]>([]);
  const [emailProposals, setEmailProposals] = useState<EmailProposal[]>([]);

  // Navigation & Role Switcher State
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [previousTab, setPreviousTab] = useState<TabId>('overview');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [roleViewOverride, setRoleViewOverride] = useState<RoleSwitcherMode | null>(null);

  // Toast State
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMsg(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 3600);
  }, []);

  // Modal States
  const [createModalKind, setCreateModalKind] = useState<'Project' | 'Task' | null>(null);
  const [showTaskletModal, setShowTaskletModal] = useState(false);
  const [showTimelineActivityModal, setShowTimelineActivityModal] = useState(false);
  const [deadlineModalItemId, setDeadlineModalItemId] = useState<string | null>(null);
  const [lifecycleModal, setLifecycleModal] = useState<{
    itemId: string;
    action: 'Completed' | 'Abandoned' | 'Reopen';
  } | null>(null);
  const [convertModalItemId, setConvertModalItemId] = useState<string | null>(null);
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [editUserTarget, setEditUserTarget] = useState<WorkspaceUser | null>(null);
  const [removeUserTarget, setRemoveUserTarget] = useState<WorkspaceUser | null>(null);
  const [welcomeEmailTarget, setWelcomeEmailTarget] = useState<WorkspaceUser | null>(null);
  const [showConnectInboxModal, setShowConnectInboxModal] = useState(false);
  const [showDriveAuthModal, setShowDriveAuthModal] = useState(false);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => Promise<void>;
  } | null>(null);

  // Test Firestore connectivity once on startup
  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  // Firebase Auth listener & workspace user verification
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setFirebaseUser(null);
        setCurrentUser(null);
        setAuthLoading(false);
        return;
      }

      if (!fbUser.email || !fbUser.emailVerified) {
        setAuthError('A verified Google email account is required to access NIWAS Projects.');
        await signOutPortal();
        setAuthLoading(false);
        return;
      }

      if (isSessionExpiredBySevenDayPolicy(fbUser)) {
        setAuthError('Your 7-day portal session has expired. Please sign in again.');
        await signOutPortal();
        setAuthLoading(false);
        return;
      }

      setAuthLoading(true);
      try {
        const emailLower = fbUser.email.trim().toLowerCase();
        if (emailLower === BOOTSTRAP_SUPER_ADMIN_EMAIL) {
          await ensureFreshWorkspaceBootstrap(fbUser);
        }

        const docId = emailToDocId(emailLower);
        const userRef = doc(db, 'users', docId);
        let userSnap;
        try {
          userSnap = await getDoc(userRef);
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${docId}`);
        }

        if (!userSnap || !userSnap.exists()) {
          setAuthError(
            `Access Denied: "${fbUser.email}" is not registered in NIWAS Projects. Contact director@spmniwas.in to request access.`
          );
          await signOutPortal();
          setFirebaseUser(null);
          setCurrentUser(null);
          setAuthLoading(false);
          return;
        }

        const userData = userSnap.data() as WorkspaceUser;
        const today = formatTodayISO();
        const needsLoginUpdate =
          userData.uid !== fbUser.uid ||
          userData.lastLogin !== today ||
          userData.lastActive !== today;

        if (needsLoginUpdate) {
          const nextHours = Number((Number(userData.usageHoursLast30Days || 0) + 0.1).toFixed(1));
          try {
            await updateDoc(userRef, {
              uid: fbUser.uid,
              lastLogin: today,
              lastActive: today,
              usageHoursLast30Days: nextHours,
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            console.warn('Non-fatal profile sync warning:', err);
          }
        }

        setAuthError(null);
        setFirebaseUser(fbUser);
        setCurrentUser({
          ...userData,
          uid: fbUser.uid,
          lastLogin: today,
          lastActive: today,
        });
      } catch (err) {
        console.error('Auth verification error:', err);
        setAuthError(
          err instanceof Error ? err.message : 'Failed to verify workspace permissions.'
        );
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsub();
  }, []);

  const isSuperAdmin =
    currentUser?.role === 'Super Admin' ||
    currentUser?.emailLower === BOOTSTRAP_SUPER_ADMIN_EMAIL;
  const isAdmin = isSuperAdmin || currentUser?.role === 'Admin';
  const canAccessTasklets = isAdmin || Boolean(currentUser?.taskletEnabled);

  // Realtime Firestore Listeners (strictly scoped to match firestore.rules)
  useEffect(() => {
    if (!firebaseUser || !currentUser) return;

    const unsubs: (() => void)[] = [];

    // 1. Current user live updates
    const myDocRef = doc(db, 'users', currentUser.id);
    unsubs.push(
      onSnapshot(
        myDocRef,
        (snap) => {
          if (snap.exists()) {
            setCurrentUser(snap.data() as WorkspaceUser);
          }
        },
        (err) => console.warn('Current user listener warning:', err.message)
      )
    );

    // 2. Directory members (readable by all workspace members)
    const dirQ = query(
      collection(db, 'directory'),
      where('workspaceTag', '==', WORKSPACE_TAG)
    );
    unsubs.push(
      onSnapshot(
        dirQ,
        (snap) => {
          const list = snap.docs.map((d) => d.data() as DirectoryMember);
          setDirectoryMembers(list);
        },
        (err) => console.error('Directory listener error:', err)
      )
    );

    // 3. Drive Config (readable by all workspace members)
    const driveDocRef = doc(db, 'settings', 'driveConfig');
    unsubs.push(
      onSnapshot(
        driveDocRef,
        (snap) => {
          if (snap.exists()) {
            setDriveConfig(snap.data() as DriveConfig);
          }
        },
        (err) => console.warn('DriveConfig listener warning:', err.message)
      )
    );

    // 4. Items (MUST filter type in ['Project', 'Task'] when !canAccessTasklets per firestore.rules)
    const itemsQ = canAccessTasklets
      ? query(collection(db, 'items'), where('workspaceTag', '==', WORKSPACE_TAG))
      : query(
          collection(db, 'items'),
          where('workspaceTag', '==', WORKSPACE_TAG),
          where('type', 'in', ['Project', 'Task'])
        );
    unsubs.push(
      onSnapshot(
        itemsQ,
        (snap) => {
          const list = snap.docs.map((d) => d.data() as PortalItem);
          setItems(list);
        },
        (err) => console.error('Items listener error:', err)
      )
    );

    // 5. Admin-only listeners
    if (isAdmin) {
      const usersQ = query(
        collection(db, 'users'),
        where('workspaceTag', '==', WORKSPACE_TAG)
      );
      unsubs.push(
        onSnapshot(
          usersQ,
          (snap) => {
            setWorkspaceUsers(snap.docs.map((d) => d.data() as WorkspaceUser));
          },
          (err) => console.error('Users listener error:', err)
        )
      );

      unsubs.push(
        onSnapshot(
          doc(db, 'settings', 'emailConfig'),
          (snap) => {
            if (snap.exists()) {
              setEmailConfig(snap.data() as EmailConfig);
            }
          },
          (err) => console.warn('EmailConfig listener warning:', err.message)
        )
      );

      unsubs.push(
        onSnapshot(
          doc(db, 'settings', 'emailTemplates'),
          (snap) => {
            if (snap.exists()) {
              const data = snap.data() as { templates?: EmailTemplate[] };
              if (Array.isArray(data.templates) && data.templates.length > 0) {
                setEmailTemplates(data.templates);
              }
            }
          },
          (err) => console.warn('EmailTemplates listener warning:', err.message)
        )
      );

      const logsQ = query(
        collection(db, 'emailLogs'),
        where('workspaceTag', '==', WORKSPACE_TAG)
      );
      unsubs.push(
        onSnapshot(
          logsQ,
          (snap) => {
            setEmailLogs(snap.docs.map((d) => d.data() as EmailLog));
          },
          (err) => console.warn('EmailLogs listener warning:', err.message)
        )
      );

      const proposalsQ = query(
        collection(db, 'emailProposals'),
        where('workspaceTag', '==', WORKSPACE_TAG)
      );
      unsubs.push(
        onSnapshot(
          proposalsQ,
          (snap) => {
            setEmailProposals(snap.docs.map((d) => d.data() as EmailProposal));
          },
          (err) => console.warn('EmailProposals listener warning:', err.message)
        )
      );
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [firebaseUser?.uid, currentUser?.id, isAdmin, canAccessTasklets]);

  // Sign-In / Reconnect Drive / Sign-Out
  const handleSignIn = async () => {
    setRoleViewOverride(null);
    if (firebaseUser && currentUser) {
      return;
    }
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGooglePopup();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleReconnectDrive = async () => {
    if (!firebaseUser) {
      showToast('Sign in with Google first to connect Google Drive.');
      return;
    }
    try {
      const token = await reconnectGoogleDrivePopup();
      if (token) {
        showToast('Google Drive connected for this session.');
      } else {
        showToast('Google Drive authorization completed.');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to connect Google Drive.');
    }
  };

  const handleSignOut = async () => {
    setRoleViewOverride(null);
    await signOutPortal();
    setActiveTab('overview');
    setSelectedItemId(null);
  };

  // Email Relay Helper + Firestore Audit Log
  const sendAndLogEmail = async (params: {
    to: string;
    subject: string;
    body: string;
  }): Promise<boolean> => {
    if (!firebaseUser) return false;
    const cfg = emailConfig || {
      webAppUrl: DEFAULT_APPS_SCRIPT_CONFIG.webAppUrl,
      secretKey: DEFAULT_APPS_SCRIPT_CONFIG.secretKey,
      senderName: DEFAULT_APPS_SCRIPT_CONFIG.senderName,
    };

    const res = await dispatchAppsScriptEmailRelay({
      webAppUrl: cfg.webAppUrl,
      secretKey: cfg.secretKey,
      senderName: cfg.senderName,
      to: params.to,
      subject: params.subject,
      body: params.body,
    });

    const logId = generateId('log');
    try {
      await setDoc(doc(db, 'emailLogs', logId), {
        id: logId,
        to: params.to,
        subject: params.subject.slice(0, 240),
        status: res.ok ? 'Dispatched' : 'Failed',
        errorDetail: (res.error || '').slice(0, 500),
        sentAtLabel: formatNowTimestamp(),
        triggeredBy: firebaseUser.uid,
        workspaceTag: WORKSPACE_TAG,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn('Unable to write emailLog:', err);
    }

    return res.ok;
  };

  const sendTemplateEmailToUser = async (
    templateId: string,
    targetUser: { name: string; email: string; role: string },
    extraTitle = ''
  ) => {
    const tpl = emailTemplates.find((t) => t.id === templateId);
    if (!tpl) return;
    const loginUrl = window.location.origin;
    const render = (s: string) =>
      s
        .replace(/\{\{name\}\}/g, targetUser.name)
        .replace(/\{\{email\}\}/g, targetUser.email)
        .replace(/\{\{role\}\}/g, targetUser.role)
        .replace(/\{\{title\}\}/g, extraTitle)
        .replace(/\{\{loginUrl\}\}/g, loginUrl);

    await sendAndLogEmail({
      to: targetUser.email,
      subject: render(tpl.subject),
      body: render(tpl.body),
    });
  };

  const lookupUserEmailById = (memberId: string): { name: string; email: string } | null => {
    const u = workspaceUsers.find((usr) => usr.id === memberId);
    if (u) return { name: u.name, email: u.email };
    const m = directoryMembers.find((dir) => dir.id === memberId);
    if (m && m.id === 'director_spmniwas_in') {
      return { name: m.name, email: BOOTSTRAP_SUPER_ADMIN_EMAIL };
    }
    return null;
  };

  const sendRoleAssignmentEmails = async (
    itemTitle: string,
    itemType: 'Project' | 'Task',
    nodalId: string,
    reportingUserId: string
  ) => {
    const loginUrl = window.location.origin;
    const nodalInfo = lookupUserEmailById(nodalId);
    if (nodalInfo) {
      await sendAndLogEmail({
        to: nodalInfo.email,
        subject: `Action Required: Assigned as ${itemType} Nodal — ${itemTitle}`,
        body: `Dear ${nodalInfo.name},\n\nYou have been assigned as the Nodal Officer for the ${itemType}: "${itemTitle}".\n\nPlease log in immediately to review details, update target dates, and track progress:\n${loginUrl}\n\nRegards,\nSPM-NIWAS Coordination Desk`,
      });
    }
    if (reportingUserId && reportingUserId !== nodalId) {
      const repInfo = lookupUserEmailById(reportingUserId);
      if (repInfo) {
        await sendAndLogEmail({
          to: repInfo.email,
          subject: `Intimation: Reporting Officer for ${itemType} — ${itemTitle}`,
          body: `Dear ${repInfo.name},\n\nYou are designated as the Reporting Officer for "${itemTitle}".\n\nTrack progress at: ${loginUrl}\n\nRegards,\nSPM-NIWAS Coordination Desk`,
        });
      }
    }
  };

  // Sidebar & Header Navigation
  const openItemDetails = (itemId: string) => {
    if (activeTab !== 'details' && activeTab !== 'timeline') {
      setPreviousTab(activeTab);
    }
    setSelectedItemId(itemId);
    setActiveTab('details');
  };

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedItemId) || null,
    [items, selectedItemId]
  );

  // Counts for Sidebar
  const counts = useMemo(() => {
    const activeNonTasklets = items.filter(
      (i) => i.type !== 'Tasklet' && i.status === 'Active'
    );
    const activeProjects = activeNonTasklets.filter((i) => i.type === 'Project').length;
    const activeTasks = activeNonTasklets.filter((i) => i.type === 'Task').length;
    const activeTasklets = items.filter((i) => {
      if (i.type !== 'Tasklet') return false;
      const b = getTaskletBucket(i);
      return b === 'Active' || b === 'Overdue';
    }).length;
    const pendingProposals = emailProposals.filter((p) => p.status === 'Pending').length;
    return {
      overview: activeNonTasklets.length,
      projects: activeProjects,
      tasks: activeTasks,
      tasklets: activeTasklets,
      proposals: pendingProposals,
    };
  }, [items, emailProposals]);

  // Item Creation Handlers
  const handleCreateProjectOrTask = async (
    kind: 'Project' | 'Task',
    payload: {
      title: string;
      description: string;
      nodalId: string;
      reportingUserId: string;
      memberIds: string[];
      dueDate: string;
    }
  ) => {
    if (!firebaseUser || !currentUser) return;
    const id = generateId(kind === 'Project' ? 'proj' : 'task');
    const nowTs = formatNowTimestamp();
    const newItem: Omit<PortalItem, 'createdAt' | 'updatedAt'> = {
      id,
      type: kind,
      status: 'Active',
      title: payload.title,
      description: payload.description,
      nodalId: payload.nodalId,
      reportingUserId: payload.reportingUserId,
      memberIds: payload.memberIds,
      dueDate: payload.dueDate,
      deadlineTime: '',
      createdDate: formatTodayISO(),
      lastChanged: nowTs,
      abandonReason: '',
      documents: [],
      updates: [],
      subTasks: [],
      timelineActivities: [],
      history: [{ timestamp: nowTs, action: `${kind} created`, by: currentUser.name }],
      createdBy: firebaseUser.uid,
      createdByName: currentUser.name,
      workspaceTag: WORKSPACE_TAG,
    };

    try {
      await setDoc(doc(db, 'items', id), {
        ...newItem,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(`${kind} created.`);
      void sendRoleAssignmentEmails(
        payload.title,
        kind,
        payload.nodalId,
        payload.reportingUserId
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `items/${id}`);
    }
  };

  const handleCreateTasklet = async (payload: {
    description: string;
    dueDate: string;
    deadlineTime: string;
    nodalId: string;
  }) => {
    if (!firebaseUser || !currentUser) return;
    const id = generateId('tlet');
    const nowTs = formatNowTimestamp();
    const shortTitle =
      payload.description.length > 90
        ? `${payload.description.slice(0, 87)}...`
        : payload.description;
    const newTasklet: Omit<PortalItem, 'createdAt' | 'updatedAt'> = {
      id,
      type: 'Tasklet',
      status: 'Active',
      title: shortTitle,
      description: payload.description,
      nodalId: payload.nodalId,
      reportingUserId: '',
      memberIds: [],
      dueDate: payload.dueDate,
      deadlineTime: payload.deadlineTime,
      createdDate: formatTodayISO(),
      lastChanged: nowTs,
      abandonReason: '',
      documents: [],
      updates: [],
      subTasks: [],
      timelineActivities: [],
      history: [{ timestamp: nowTs, action: 'Tasklet created', by: currentUser.name }],
      createdBy: firebaseUser.uid,
      createdByName: currentUser.name,
      workspaceTag: WORKSPACE_TAG,
    };
    try {
      await setDoc(doc(db, 'items', id), {
        ...newTasklet,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast('Tasklet created.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `items/${id}`);
    }
  };

  // Item Mutation Helpers
  const updateItemFields = async (
    itemId: string,
    patch: Record<string, unknown>,
    historyAction?: string
  ) => {
    if (!currentUser) return;
    const target = items.find((i) => i.id === itemId);
    const nowTs = formatNowTimestamp();
    const nextHistory = historyAction
      ? [
          ...(target?.history || []).slice(-95),
          { timestamp: nowTs, action: historyAction, by: currentUser.name },
        ]
      : target?.history || [];
    try {
      await updateDoc(doc(db, 'items', itemId), {
        ...patch,
        lastChanged: nowTs,
        history: nextHistory,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `items/${itemId}`);
    }
  };

  const handleSaveTaskletDescription = async (taskletId: string, desc: string) => {
    const shortTitle = desc.length > 90 ? `${desc.slice(0, 87)}...` : desc || 'Tasklet';
    await updateItemFields(taskletId, { description: desc, title: shortTitle });
  };

  const handleRequestTaskletAction = (tasklet: PortalItem, action: 'close' | 'abandon') => {
    setConfirmState({
      title: action === 'close' ? 'Close Tasklet' : 'Abandon Tasklet',
      message:
        action === 'close'
          ? `Mark Tasklet "${tasklet.title}" as Closed?`
          : `Mark Tasklet "${tasklet.title}" as Abandoned?`,
      confirmLabel: action === 'close' ? 'Close Tasklet' : 'Abandon Tasklet',
      danger: action === 'abandon',
      onConfirm: async () => {
        await updateItemFields(
          tasklet.id,
          {
            status: action === 'close' ? 'Closed' : 'Abandoned',
            description: tasklet.description,
          },
          action === 'close' ? 'Tasklet closed' : 'Tasklet abandoned'
        );
        showToast(action === 'close' ? 'Tasklet closed.' : 'Tasklet marked Abandoned.');
      },
    });
  };

  const handleRequestSaveManagement = (
    itemId: string,
    nodalId: string,
    reportingUserId: string,
    memberIds: string[]
  ) => {
    if (!isAdmin) {
      showToast('Only Administrators can reassign Nodal or Reporting officers.');
      return;
    }
    const target = items.find((i) => i.id === itemId);
    if (!target) return;
    setConfirmState({
      title: `Confirm ${target.type} Role Assignment`,
      message:
        'Update Nodal Officer, Reporting Officer, and Team Members? Notification emails will be dispatched to newly assigned officers.',
      confirmLabel: 'Confirm & Save Roles',
      onConfirm: async () => {
        await updateItemFields(
          itemId,
          { nodalId, reportingUserId, memberIds },
          'Management roles updated'
        );
        showToast('Management roles updated.');
        if (nodalId !== target.nodalId || reportingUserId !== target.reportingUserId) {
          void sendRoleAssignmentEmails(
            target.title,
            target.type === 'Project' ? 'Project' : 'Task',
            nodalId,
            reportingUserId
          );
        }
      },
    });
  };

  const handleRequestDeleteDocument = (itemId: string, docItem: PortalDocument) => {
    setConfirmState({
      title: 'Remove Supporting Document',
      message: `Remove "${docItem.name}" from this item?${
        docItem.source === 'Drive' ? ' The linked file in Google Drive will also be deleted.' : ''
      }`,
      confirmLabel: 'Delete Document',
      danger: true,
      onConfirm: async () => {
        const target = items.find((i) => i.id === itemId);
        if (!target) return;
        const nextDocs = (target.documents || []).filter((d) => d.id !== docItem.id);
        await updateItemFields(
          itemId,
          { documents: nextDocs },
          `Document removed: ${docItem.name}`
        );
        if (docItem.source === 'Drive' && docItem.driveFileId) {
          void deleteDriveFile(docItem.driveFileId);
        }
        showToast('Supporting document removed.');
      },
    });
  };

  // User Management Handlers
  const handleAddUser = async (payload: {
    name: string;
    email: string;
    role: 'Admin' | 'User';
    sendWelcome: boolean;
  }) => {
    const id = emailToDocId(payload.email);
    const existing = workspaceUsers.find((u) => u.id === id);
    if (existing) {
      showToast(`User ${payload.email} already exists in this workspace.`);
      return;
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'users', id), {
      id,
      uid: '',
      name: payload.name,
      email: payload.email,
      emailLower: payload.email.toLowerCase(),
      role: payload.role,
      taskletEnabled: payload.role === 'Admin',
      lastLogin: '',
      lastActive: '',
      usageHoursLast30Days: 0,
      workspaceTag: WORKSPACE_TAG,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'directory', id), {
      id,
      name: payload.name,
      role: payload.role,
      taskletEnabled: payload.role === 'Admin',
      workspaceTag: WORKSPACE_TAG,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      showToast(`Added ${payload.name} (${payload.role}).`);
      if (payload.sendWelcome) {
        void sendTemplateEmailToUser('tpl-welcome', {
          name: payload.name,
          email: payload.email,
          role: payload.role,
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${id}`);
    }
  };

  const handleEditUserSave = async (
    user: WorkspaceUser,
    next: { name: string; email: string; role: 'Admin' | 'User' }
  ) => {
    const newId = emailToDocId(next.email);
    const batch = writeBatch(db);

    if (newId === user.id) {
      batch.update(doc(db, 'users', user.id), {
        name: next.name,
        email: next.email,
        emailLower: next.email.toLowerCase(),
        role: next.role,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'directory', user.id), {
        name: next.name,
        role: next.role,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(doc(db, 'users', newId), {
        id: newId,
        uid: '',
        name: next.name,
        email: next.email,
        emailLower: next.email.toLowerCase(),
        role: next.role,
        taskletEnabled: user.taskletEnabled,
        lastLogin: user.lastLogin || '',
        lastActive: user.lastActive || '',
        usageHoursLast30Days: user.usageHoursLast30Days || 0,
        workspaceTag: WORKSPACE_TAG,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'directory', newId), {
        id: newId,
        name: next.name,
        role: next.role,
        taskletEnabled: user.taskletEnabled,
        workspaceTag: WORKSPACE_TAG,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      for (const it of items) {
        const needsUpdate =
          it.nodalId === user.id ||
          it.reportingUserId === user.id ||
          (it.memberIds || []).includes(user.id);
        if (needsUpdate) {
          batch.update(doc(db, 'items', it.id), {
            nodalId: it.nodalId === user.id ? newId : it.nodalId,
            reportingUserId:
              it.reportingUserId === user.id ? newId : it.reportingUserId,
            memberIds: (it.memberIds || []).map((m) => (m === user.id ? newId : m)),
            updatedAt: serverTimestamp(),
          });
        }
      }
      batch.delete(doc(db, 'users', user.id));
      batch.delete(doc(db, 'directory', user.id));
    }

    try {
      await batch.commit();
      showToast(`Updated user ${next.name}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.id}`);
    }
  };

  const handleReassignAndDeleteUser = async (
    targetUser: WorkspaceUser,
    replacementUserId: string
  ) => {
    const batch = writeBatch(db);
    for (const it of items) {
      const needsUpdate =
        it.nodalId === targetUser.id ||
        it.reportingUserId === targetUser.id ||
        (it.memberIds || []).includes(targetUser.id);
      if (needsUpdate) {
        batch.update(doc(db, 'items', it.id), {
          nodalId: it.nodalId === targetUser.id ? replacementUserId : it.nodalId,
          reportingUserId:
            it.reportingUserId === targetUser.id ? '' : it.reportingUserId,
          memberIds: (it.memberIds || []).filter((m) => m !== targetUser.id),
          updatedAt: serverTimestamp(),
        });
      }
    }
    batch.delete(doc(db, 'users', targetUser.id));
    batch.delete(doc(db, 'directory', targetUser.id));

    try {
      await batch.commit();
      showToast(`Removed ${targetUser.name} from workspace.`);
      void sendTemplateEmailToUser('tpl-user-removed', {
        name: targetUser.name,
        email: targetUser.email,
        role: targetUser.role,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${targetUser.id}`);
    }
  };

  const handleToggleTaskletAccess = async (user: WorkspaceUser, enabled: boolean) => {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', user.id), {
      taskletEnabled: enabled,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'directory', user.id), {
      taskletEnabled: enabled,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      showToast(
        `Tasklet access ${enabled ? 'enabled' : 'disabled'} for ${user.name}.`
      );
      if (enabled) {
        void sendTemplateEmailToUser('tpl-tasklet-access', {
          name: user.name,
          email: user.email,
          role: user.role,
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.id}`);
    }
  };

  // Effective Role View State (drives Login Screen / User / Admin / Super Admin floating switcher)
  const maxAllowedRole: 'Super Admin' | 'Admin' | 'User' | 'signed-out' =
    firebaseUser && currentUser
      ? isSuperAdmin
        ? 'Super Admin'
        : isAdmin
        ? 'Admin'
        : 'User'
      : 'signed-out';

  const activeViewMode: RoleSwitcherMode = (() => {
    if (roleViewOverride === 'login') return 'login';
    if (firebaseUser && currentUser) {
      if (isSuperAdmin) return roleViewOverride || 'Super Admin';
      if (isAdmin) return roleViewOverride === 'User' ? 'User' : 'Admin';
      return 'User';
    }
    return roleViewOverride || 'login';
  })();

  const effectiveRole: UserRole =
    activeViewMode === 'login'
      ? currentUser?.role || 'User'
      : activeViewMode;
  const effectiveIsSuperAdmin = effectiveRole === 'Super Admin';
  const effectiveIsAdmin = effectiveIsSuperAdmin || effectiveRole === 'Admin';
  const effectiveCanAccessTasklets =
    effectiveIsAdmin || Boolean(currentUser?.taskletEnabled);

  useEffect(() => {
    if ((activeTab === 'nodals' || activeTab === 'email-settings') && !effectiveIsAdmin) {
      setActiveTab('overview');
    } else if (activeTab === 'tasklets' && !effectiveCanAccessTasklets) {
      setActiveTab('overview');
    }
  }, [activeTab, effectiveIsAdmin, effectiveCanAccessTasklets]);

  const handleSelectRoleMode = (mode: RoleSwitcherMode) => {
    setRoleViewOverride(mode);
    if (mode === 'login') return;
    if (!firebaseUser || !currentUser) {
      showToast(`Previewing ${mode} layout — sign in via Login Screen to sync live data.`);
    } else {
      showToast(`Switched view to ${mode}.`);
    }
  };

  // Loading & Login Gates
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-semibold text-slate-500">
            Verifying SPM-NIWAS workspace session...
          </p>
        </div>
      </div>
    );
  }

  if (activeViewMode === 'login') {
    return (
      <>
        <LoginGate
          errorMessage={authError}
          isSigningIn={isSigningIn}
          onSignIn={() => void handleSignIn()}
        />
        <RoleSwitcherBar
          activeMode={activeViewMode}
          maxAllowedRole={maxAllowedRole}
          onSelectMode={handleSelectRoleMode}
        />
        <Toast message={toastMsg} />
      </>
    );
  }

  const displayUser: WorkspaceUser =
    firebaseUser && currentUser
      ? { ...currentUser, role: effectiveRole }
      : {
          id: 'preview_user',
          uid: '',
          name:
            effectiveRole === 'Super Admin'
              ? 'Director SPM-NIWAS (Preview)'
              : effectiveRole === 'Admin'
              ? 'Admin Officer (Preview)'
              : 'Standard Officer (Preview)',
          email: 'preview@spmniwas.in',
          emailLower: 'preview@spmniwas.in',
          role: effectiveRole,
          taskletEnabled: effectiveCanAccessTasklets,
          lastLogin: '',
          lastActive: '',
          usageHoursLast30Days: 0,
          workspaceTag: WORKSPACE_TAG,
        };

  const guardAuthenticatedWrite = (): boolean => {
    if (!firebaseUser || !currentUser) {
      showToast('Preview mode: Sign in with Google to create or modify records.');
      return false;
    }
    return true;
  };

  const deadlineTargetItem = deadlineModalItemId
    ? items.find((i) => i.id === deadlineModalItemId) || null
    : null;
  const lifecycleTargetItem = lifecycleModal
    ? items.find((i) => i.id === lifecycleModal.itemId) || null
    : null;
  const convertTargetItem = convertModalItemId
    ? items.find((i) => i.id === convertModalItemId) || null
    : null;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={(tab) => setActiveTab(tab)}
        counts={counts}
        canManageUsers={effectiveIsAdmin}
        canAccessTasklets={effectiveCanAccessTasklets}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <Header
          activeTab={activeTab}
          canDirectCreate={effectiveIsAdmin}
          canAccessTasklets={effectiveCanAccessTasklets}
          onOpenAddTasklet={() => {
            if (guardAuthenticatedWrite()) setShowTaskletModal(true);
          }}
          onOpenAddTask={() => {
            if (guardAuthenticatedWrite()) setCreateModalKind('Task');
          }}
          onOpenAddProject={() => {
            if (guardAuthenticatedWrite()) setCreateModalKind('Project');
          }}
          userName={displayUser.name}
          userEmail={displayUser.email}
          userRole={displayUser.role}
          photoURL={firebaseUser?.photoURL || undefined}
          onOpenFullCalendar={() => {
            if (activeTab !== 'calendar') setPreviousTab(activeTab);
            setActiveTab('calendar');
          }}
          onReconnectDrive={handleReconnectDrive}
          onSignOut={() => void handleSignOut()}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 w-full max-w-[1600px] mx-auto pb-20 lg:pb-8">
          {activeTab === 'overview' && (
            <DashboardView
              items={items}
              members={directoryMembers}
              onOpenItem={openItemDetails}
            />
          )}

          {activeTab === 'projects' && (
            <ProjectsView
              items={items}
              members={directoryMembers}
              onOpenItem={openItemDetails}
            />
          )}

          {activeTab === 'tasks' && (
            <TasksView
              items={items}
              members={directoryMembers}
              onOpenItem={openItemDetails}
            />
          )}

          {activeTab === 'tasklets' && effectiveCanAccessTasklets && (
            <TaskletsView
              items={items}
              onSaveTaskletDescription={handleSaveTaskletDescription}
              onRequestTaskletAction={handleRequestTaskletAction}
              onShowToast={showToast}
            />
          )}

          {activeTab === 'calendar' && (
            <OfficeCalendarView onBack={() => setActiveTab(previousTab || 'overview')} />
          )}

          {activeTab === 'details' && selectedItem && (
            <ItemDetailsView
              item={selectedItem}
              members={directoryMembers}
              driveConfig={driveConfig}
              currentUserId={displayUser.id}
              currentUserName={displayUser.name}
              currentUserEmail={displayUser.email}
              currentUserRole={displayUser.role}
              photoURL={firebaseUser?.photoURL || undefined}
              onBack={() =>
                setActiveTab(
                  previousTab === 'details' || previousTab === 'timeline'
                    ? selectedItem.type === 'Project'
                      ? 'projects'
                      : 'tasks'
                    : previousTab
                )
              }
              onBackToDashboard={() => setActiveTab('overview')}
              onBackToList={() =>
                setActiveTab(selectedItem.type === 'Project' ? 'projects' : 'tasks')
              }
              onOpenFullCalendar={() => {
                setPreviousTab('details');
                setActiveTab('calendar');
              }}
              onReconnectDrive={handleReconnectDrive}
              onDriveAuthRequired={() => setShowDriveAuthModal(true)}
              onSignOut={() => void handleSignOut()}
              onUpdateTitle={async (itemId, nextTitle) => {
                await updateItemFields(
                  itemId,
                  { title: nextTitle },
                  `Title updated to "${nextTitle}"`
                );
                showToast('Title updated.');
              }}
              onUpdateDescription={async (itemId, nextHtml) => {
                await updateItemFields(itemId, { description: nextHtml }, 'Description updated');
                showToast('Description saved.');
              }}
              onOpenDeadlineModal={(itemId) => setDeadlineModalItemId(itemId)}
              onRequestSaveManagement={handleRequestSaveManagement}
              onAddDocument={async (itemId, docItem) => {
                const target = items.find((i) => i.id === itemId);
                if (!target) return;
                await updateItemFields(
                  itemId,
                  { documents: [...(target.documents || []), docItem] },
                  `Document added: ${docItem.name}`
                );
                showToast(`Attached "${docItem.name}".`);
              }}
              onRequestDeleteDocument={handleRequestDeleteDocument}
              onAddUpdate={async (itemId, text) => {
                const target = items.find((i) => i.id === itemId);
                if (!target) return;
                const entry = {
                  id: generateId('upd'),
                  text,
                  by: displayUser.name,
                  byId: displayUser.id,
                  timestamp: formatNowTimestamp(),
                };
                await updateItemFields(
                  itemId,
                  { updates: [...(target.updates || []), entry] },
                  'Progress update logged'
                );
                showToast('Progress update added.');
              }}
              onAddSubTask={async (itemId, subTask: ProjectSubTask) => {
                const target = items.find((i) => i.id === itemId);
                if (!target) return;
                await updateItemFields(
                  itemId,
                  { subTasks: [...(target.subTasks || []), subTask] },
                  `Project task added: ${subTask.name}`
                );
                showToast('Project task added.');
              }}
              onToggleSubTask={async (itemId, subTaskId) => {
                const target = items.find((i) => i.id === itemId);
                if (!target) return;
                const nextSubTasks = (target.subTasks || []).map((s) =>
                  s.id === subTaskId
                    ? {
                        ...s,
                        status: (s.status === 'Completed' ? 'Active' : 'Completed') as
                          | 'Active'
                          | 'Completed',
                        completedDate: s.status === 'Completed' ? '' : formatTodayISO(),
                      }
                    : s
                );
                await updateItemFields(
                  itemId,
                  { subTasks: nextSubTasks },
                  'Project task status toggled'
                );
              }}
              onDeleteSubTask={async (itemId, subTaskId) => {
                const target = items.find((i) => i.id === itemId);
                if (!target) return;
                const nextSubTasks = (target.subTasks || []).filter((s) => s.id !== subTaskId);
                await updateItemFields(
                  itemId,
                  { subTasks: nextSubTasks },
                  'Project task removed'
                );
                showToast('Project task removed.');
              }}
              onOpenTimeline={() => setActiveTab('timeline')}
              onOpenLifecycleAction={(itemId, action) =>
                setLifecycleModal({ itemId, action })
              }
              onOpenConvertToProject={(itemId) => setConvertModalItemId(itemId)}
              onShowToast={(msg) => showToast(msg)}
            />
          )}

          {activeTab === 'timeline' && selectedItem && (
            <ProjectTimelineView
              project={selectedItem}
              members={directoryMembers}
              onBackToProject={() => setActiveTab('details')}
              onBackToDashboard={() => setActiveTab('overview')}
              onBackToProjects={() => setActiveTab('projects')}
              onOpenAddActivity={() => setShowTimelineActivityModal(true)}
              userName={displayUser.name}
              userEmail={displayUser.email}
              userRole={displayUser.role}
              photoURL={firebaseUser?.photoURL || undefined}
              onOpenFullCalendar={() => {
                setPreviousTab('timeline');
                setActiveTab('calendar');
              }}
              onReconnectDrive={handleReconnectDrive}
              onSignOut={() => void handleSignOut()}
            />
          )}

          {activeTab === 'nodals' && effectiveIsAdmin && (
            <UsersView
              users={workspaceUsers}
              items={items}
              currentUserRole={displayUser.role}
              onOpenAddUser={() => {
                if (guardAuthenticatedWrite()) setShowAddUserModal(true);
              }}
              onOpenEditUser={(u) => setEditUserTarget(u)}
              onOpenRemoveUser={(u) => setRemoveUserTarget(u)}
              onOpenWelcomeEmail={(u) => setWelcomeEmailTarget(u)}
              onToggleTaskletAccess={handleToggleTaskletAccess}
            />
          )}

          {activeTab === 'email-settings' && effectiveIsAdmin && (
            <EmailAiView
              emailConfig={emailConfig}
              driveConfig={driveConfig}
              emailTemplates={emailTemplates}
              emailLogs={emailLogs}
              emailProposals={emailProposals}
              currentUserEmail={displayUser.email}
              onSaveEmailConfig={async (next) => {
                if (!guardAuthenticatedWrite() || !firebaseUser) return;
                try {
                  await updateDoc(doc(db, 'settings', 'emailConfig'), {
                    ...next,
                    updatedBy: firebaseUser.uid,
                    updatedAt: serverTimestamp(),
                  });
                  showToast('Email engine configuration saved.');
                } catch (err) {
                  handleFirestoreError(err, OperationType.UPDATE, 'settings/emailConfig');
                }
              }}
              onSaveDriveConfig={async (folderId, folderName) => {
                if (!guardAuthenticatedWrite() || !firebaseUser) return;
                try {
                  await updateDoc(doc(db, 'settings', 'driveConfig'), {
                    sharedFolderId: folderId,
                    sharedFolderName: folderName,
                    updatedBy: firebaseUser.uid,
                    updatedAt: serverTimestamp(),
                  });
                } catch (err) {
                  handleFirestoreError(err, OperationType.UPDATE, 'settings/driveConfig');
                }
              }}
              onSendTestEmail={async () => {
                if (!guardAuthenticatedWrite() || !currentUser) return;
                const ok = await sendAndLogEmail({
                  to: currentUser.email,
                  subject: 'Test Email — SPM-NIWAS Coordination Portal',
                  body: `Dear ${currentUser.name},\n\nThis is a verification message confirming your Google Apps Script Email Engine configuration is working properly.\n\nRegards,\nSPM-NIWAS Coordination Desk`,
                });
                showToast(
                  ok
                    ? `Test email dispatched to ${currentUser.email}.`
                    : 'Test email failed. Check Email History for error details.'
                );
              }}
              onSaveEmailTemplates={async (nextTemplates) => {
                if (!guardAuthenticatedWrite() || !firebaseUser) return;
                try {
                  await updateDoc(doc(db, 'settings', 'emailTemplates'), {
                    templates: nextTemplates,
                    updatedBy: firebaseUser.uid,
                    updatedAt: serverTimestamp(),
                  });
                } catch (err) {
                  handleFirestoreError(err, OperationType.UPDATE, 'settings/emailTemplates');
                }
              }}
              onOpenConnectInboxModal={() => {
                if (guardAuthenticatedWrite()) setShowConnectInboxModal(true);
              }}
              onRemoveConnectedInbox={async (emailToRemove) => {
                if (!guardAuthenticatedWrite() || !firebaseUser) return;
                const currentList = emailConfig?.connectedInboxes || [];
                try {
                  await updateDoc(doc(db, 'settings', 'emailConfig'), {
                    connectedInboxes: currentList.filter((b) => b.email !== emailToRemove),
                    updatedBy: firebaseUser.uid,
                    updatedAt: serverTimestamp(),
                  });
                  showToast(`Removed ${emailToRemove} from monitored inboxes.`);
                } catch (err) {
                  handleFirestoreError(err, OperationType.UPDATE, 'settings/emailConfig');
                }
              }}
              onSaveProposal={async (prop) => {
                if (!guardAuthenticatedWrite() || !firebaseUser) return;
                try {
                  await setDoc(doc(db, 'emailProposals', prop.id), {
                    ...prop,
                    createdBy: firebaseUser.uid,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                  });
                } catch (err) {
                  handleFirestoreError(err, OperationType.CREATE, `emailProposals/${prop.id}`);
                }
              }}
              onImportProposalAsTask={async (prop) => {
                if (!guardAuthenticatedWrite() || !currentUser) return;
                await handleCreateProjectOrTask('Task', {
                  title: capitalizeFirstLetter(prop.subject),
                  description: prop.proposedSummary,
                  nodalId: currentUser.id,
                  reportingUserId: '',
                  memberIds: [],
                  dueDate: prop.suggestedDeadline || '',
                });
                try {
                  await updateDoc(doc(db, 'emailProposals', prop.id), {
                    status: 'Imported',
                    updatedAt: serverTimestamp(),
                  });
                } catch (err) {
                  handleFirestoreError(err, OperationType.UPDATE, `emailProposals/${prop.id}`);
                }
              }}
              onDismissProposal={async (proposalId) => {
                if (!guardAuthenticatedWrite()) return;
                try {
                  await updateDoc(doc(db, 'emailProposals', proposalId), {
                    status: 'Dismissed',
                    updatedAt: serverTimestamp(),
                  });
                  showToast('Proposal dismissed.');
                } catch (err) {
                  handleFirestoreError(err, OperationType.UPDATE, `emailProposals/${proposalId}`);
                }
              }}
              onClearHistory={async () => {
                if (!guardAuthenticatedWrite()) return;
                const batch = writeBatch(db);
                emailLogs.forEach((l) => batch.delete(doc(db, 'emailLogs', l.id)));
                try {
                  await batch.commit();
                  showToast('Email history cleared.');
                } catch (err) {
                  handleFirestoreError(err, OperationType.DELETE, 'emailLogs');
                }
              }}
              onDriveAuthRequired={() => setShowDriveAuthModal(true)}
              onShowToast={(msg) => showToast(msg)}
            />
          )}
        </main>
      </div>

      {/* Modals (active when authenticated) */}
      {firebaseUser && currentUser && (
        <>
          {createModalKind && (
            <ItemCreateModal
              kind={createModalKind}
              members={directoryMembers}
              defaultNodalId={currentUser.id}
              onClose={() => setCreateModalKind(null)}
              onSubmit={(payload) => handleCreateProjectOrTask(createModalKind, payload)}
              onShowToast={(msg) => showToast(msg)}
            />
          )}

          {showTaskletModal && (
            <TaskletCreateModal
              members={directoryMembers}
              defaultNodalId={currentUser.id}
              onClose={() => setShowTaskletModal(false)}
              onSubmit={handleCreateTasklet}
              onShowToast={(msg) => showToast(msg)}
            />
          )}

          {showTimelineActivityModal && selectedItem && (
            <TimelineActivityModal
              onClose={() => setShowTimelineActivityModal(false)}
              onSubmit={async (name, deadline) => {
                const act = {
                  id: generateId('act'),
                  name,
                  deadline,
                  addedBy: currentUser.name,
                  createdAt: formatTodayISO(),
                };
                await updateItemFields(
                  selectedItem.id,
                  { timelineActivities: [...(selectedItem.timelineActivities || []), act] },
                  `Timeline activity added: ${name}`
                );
                showToast('Third-party activity added to timeline.');
              }}
            />
          )}

      {deadlineTargetItem && (
        <TaskDeadlineModal
          item={deadlineTargetItem}
          onClose={() => setDeadlineModalItemId(null)}
          onSave={async (itemId, nextDueDate) => {
            await updateItemFields(
              itemId,
              { dueDate: nextDueDate },
              `Deadline updated to ${nextDueDate || 'None'}`
            );
            showToast('Deadline updated.');
          }}
        />
      )}

      {lifecycleTargetItem && lifecycleModal && (
        <LifecycleActionModal
          item={lifecycleTargetItem}
          action={lifecycleModal.action}
          onClose={() => setLifecycleModal(null)}
          onConfirm={async (itemId, action, reason) => {
            if (action === 'Completed') {
              await updateItemFields(itemId, { status: 'Completed' }, 'Marked Completed');
              showToast(`${lifecycleTargetItem.type} marked Completed.`);
            } else if (action === 'Abandoned') {
              await updateItemFields(
                itemId,
                { status: 'Abandoned', abandonReason: reason || '' },
                `Abandoned: ${reason || ''}`
              );
              showToast(`${lifecycleTargetItem.type} marked Abandoned.`);
            } else {
              await updateItemFields(
                itemId,
                { status: 'Active', abandonReason: '' },
                'Reopened to Active'
              );
              showToast(`${lifecycleTargetItem.type} reopened.`);
            }
          }}
        />
      )}

      {convertTargetItem && (
        <ConvertToProjectModal
          item={convertTargetItem}
          onClose={() => setConvertModalItemId(null)}
          onConfirm={async (itemId) => {
            await updateItemFields(itemId, { type: 'Project' }, 'Converted Task to Project');
            showToast('Task converted to Project.');
          }}
        />
      )}

      {showAddUserModal && (
        <AddUserModal
          onClose={() => setShowAddUserModal(false)}
          onSubmit={handleAddUser}
        />
      )}

      {editUserTarget && (
        <EditUserModal
          user={editUserTarget}
          onClose={() => setEditUserTarget(null)}
          onConfirmSave={handleEditUserSave}
        />
      )}

      {removeUserTarget && (
        <ReassignAndDeleteUserModal
          targetUser={removeUserTarget}
          allUsers={workspaceUsers}
          items={items}
          onClose={() => setRemoveUserTarget(null)}
          onConfirmDelete={handleReassignAndDeleteUser}
        />
      )}

      {welcomeEmailTarget && (
        <WelcomeEmailModal
          user={welcomeEmailTarget}
          template={emailTemplates.find((t) => t.id === 'tpl-welcome')}
          onClose={() => setWelcomeEmailTarget(null)}
          onSend={async (to, subject, body) => {
            const ok = await sendAndLogEmail({ to, subject, body });
            showToast(
              ok ? `Welcome email sent to ${to}.` : 'Failed to dispatch welcome email.'
            );
          }}
          onShowToast={(msg) => showToast(msg)}
        />
      )}

      {showConnectInboxModal && (
        <ConnectInboxModal
          onClose={() => setShowConnectInboxModal(false)}
          onAdd={async (inboxEmail) => {
            const currentList = emailConfig?.connectedInboxes || [];
            if (currentList.some((b) => b.email === inboxEmail)) {
              showToast('Inbox is already monitored.');
              return;
            }
            const nextList = [
              ...currentList,
              {
                email: inboxEmail,
                provider: 'Google Workspace',
                status: 'Connected',
                lastScan: formatNowTimestamp(),
              },
            ];
            try {
              await updateDoc(doc(db, 'settings', 'emailConfig'), {
                connectedInboxes: nextList,
                updatedBy: firebaseUser.uid,
                updatedAt: serverTimestamp(),
              });
              showToast(`Added ${inboxEmail} to AI Inbox.`);
            } catch (err) {
              handleFirestoreError(err, OperationType.UPDATE, 'settings/emailConfig');
            }
          }}
        />
      )}

      {showDriveAuthModal && (
        <DriveAuthModal
          onClose={() => setShowDriveAuthModal(false)}
          onReconnect={handleReconnectDrive}
        />
      )}

      {confirmState && (
        <ConfirmModal
          title={confirmState.title}
          message={confirmState.message}
          confirmLabel={confirmState.confirmLabel}
          danger={confirmState.danger}
          onClose={() => setConfirmState(null)}
          onConfirm={confirmState.onConfirm}
        />
      )}
        </>
      )}

      <RoleSwitcherBar
        activeMode={activeViewMode}
        maxAllowedRole={maxAllowedRole}
        onSelectMode={handleSelectRoleMode}
      />
      <Toast message={toastMsg} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PortalShell />
    </ErrorBoundary>
  );
}
