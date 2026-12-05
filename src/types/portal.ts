export type UserRole = 'Super Admin' | 'Admin' | 'User';

export type ItemType = 'Project' | 'Task' | 'Tasklet';
export type ItemStatus = 'Active' | 'Completed' | 'Abandoned' | 'Closed';

export type TabId =
  | 'overview'
  | 'projects'
  | 'tasks'
  | 'tasklets'
  | 'details'
  | 'timeline'
  | 'calendar'
  | 'nodals'
  | 'email-settings';

export type UsersSubTab = 'all' | 'usage' | 'tasklet';
export type EmailSubTab = 'engine' | 'proposals' | 'templates' | 'triggers' | 'history';
export type TaskletBucket = 'All' | 'Overdue' | 'Active' | 'Abandoned' | 'Closed';
export type TaskAgeFilter = 'all' | 'oldest' | 'gt7' | 'gt30';

export interface WorkspaceUser {
  id: string;
  uid: string;
  name: string;
  email: string;
  emailLower: string;
  role: UserRole;
  taskletEnabled: boolean;
  lastLogin: string;
  lastActive: string;
  usageHoursLast30Days: number;
  workspaceTag: 'spm_niwas';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DirectoryMember {
  id: string;
  name: string;
  role: UserRole;
  taskletEnabled: boolean;
  workspaceTag: 'spm_niwas';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PortalDocument {
  id: string;
  name: string;
  source: 'Drive' | 'URL';
  url: string;
  driveFileId: string;
  mimeType: string;
  sizeBytes: number;
  addedAt: string;
  addedBy: string;
}

export interface PortalUpdate {
  id: string;
  text: string;
  by: string;
  byId: string;
  timestamp: string;
}

export interface ProjectSubTask {
  id: string;
  name: string;
  assigneeId: string;
  status: 'Active' | 'Completed';
  dueDate: string;
  completedDate: string;
  createdAt: string;
}

export interface TimelineActivity {
  id: string;
  name: string;
  deadline: string;
  addedBy: string;
  createdAt: string;
}

export interface HistoryEntry {
  timestamp: string;
  action: string;
  by: string;
}

export interface PortalItem {
  id: string;
  type: ItemType;
  status: ItemStatus;
  title: string;
  description: string;
  nodalId: string;
  reportingUserId: string;
  memberIds: string[];
  dueDate: string;
  deadlineTime: string;
  createdDate: string;
  lastChanged: string;
  abandonReason: string;
  documents: PortalDocument[];
  updates: PortalUpdate[];
  subTasks: ProjectSubTask[];
  timelineActivities: TimelineActivity[];
  history: HistoryEntry[];
  createdBy: string;
  createdByName: string;
  workspaceTag: 'spm_niwas';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  isSystem: boolean;
}

export interface ConnectedInbox {
  email: string;
  provider: string;
  status: string;
  lastScan: string;
}

export interface EmailConfig {
  id: 'emailConfig';
  webAppUrl: string;
  secretKey: string;
  senderName: string;
  connectedInboxes: ConnectedInbox[];
  workspaceTag: 'spm_niwas';
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DriveConfig {
  id: 'driveConfig';
  sharedFolderId: string;
  sharedFolderName: string;
  workspaceTag: 'spm_niwas';
  updatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EmailLog {
  id: string;
  to: string;
  subject: string;
  status: 'Dispatched' | 'Failed';
  errorDetail: string;
  sentAtLabel: string;
  triggeredBy: string;
  workspaceTag: 'spm_niwas';
  createdAt?: unknown;
}

export interface EmailProposal {
  id: string;
  inboxEmail: string;
  sender: string;
  subject: string;
  receivedAt: string;
  proposedSummary: string;
  urgency: 'Normal' | 'High' | 'Urgent';
  suggestedDeadline: string;
  status: 'Pending' | 'Imported' | 'Dismissed';
  createdBy: string;
  workspaceTag: 'spm_niwas';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EmailTriggerSpec {
  event: string;
  description: string;
  location: string;
  recipient: string;
  mode: 'Automatic' | 'Manual' | 'Manual / Configurable';
  templateId: string | null;
  subjectLabel: string;
}

export const BOOTSTRAP_SUPER_ADMIN_EMAIL = 'director@spmniwas.in';
export const WORKSPACE_TAG = 'spm_niwas' as const;
export const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const SESSION_TIMESTAMP_KEY = 'niwas_google_auth_login_ts';

export const PAGE_SIZE = 25;
export const TASKLET_PAGE_SIZE = 10;

export const WORD_LIMITS = {
  DESCRIPTION: 50,
  UPDATE: 100,
  SUBTASK_NAME: 10,
  ABANDON_REASON: 20,
  TASKLET_DESC: 50,
} as const;

export const ITEM_LIMITS = {
  TASK_DOCS: 10,
  PROJECT_DOCS: 25,
  TASK_UPDATES: 20,
  PROJECT_UPDATES: 50,
  PROJECT_SUBTASKS: 50,
} as const;

export const DEFAULT_APPS_SCRIPT_CONFIG = {
  deploymentId: 'AKfycbzeHzx6bLdRCnqjU1_G8QCcLfIZWz4EWBTVZnkbWm12D3P8pjMVDXekLl3bcVEUyrlbpA',
  webAppUrl:
    'https://script.google.com/macros/s/AKfycbzeHzx6bLdRCnqjU1_G8QCcLfIZWz4EWBTVZnkbWm12D3P8pjMVDXekLl3bcVEUyrlbpA/exec',
  secretKey: 'NIWAS_2026_SECURE_MAIL_KEY',
  senderName: 'SPM-NIWAS Coordination Desk',
} as const;

export const INITIAL_EMAIL_TEMPLATES: EmailTemplate[] = [
  {
    id: 'tpl-welcome',
    name: 'Welcome Email',
    subject: 'Welcome to SPM-NIWAS Task & Project Management Portal',
    body: 'Dear {{name}},\n\nYou have been added to the SPM-NIWAS Task & Project Management Portal with "{{role}}" access.\n\nLogin URL: {{loginUrl}}\n\nPlease sign in at the link above using your Google account ({{email}}) to review your assigned tasks and projects.\n\nRegards,\nSPM-NIWAS Coordination Desk',
    isSystem: true,
  },
  {
    id: 'tpl-tasklet-access',
    name: 'Tasklet Feature Access Granted',
    subject: 'Tasklet Feature Access Enabled — SPM-NIWAS Portal',
    body: 'Dear {{name}},\n\nYou have been granted access to the Tasklet feature on the SPM-NIWAS Task & Project Management Portal.\n\nYou can now create and manage lightweight Tasklets directly from your dashboard:\n{{loginUrl}}\n\nPlease sign in using your Google account ({{email}}) to get started.\n\nRegards,\nSPM-NIWAS Coordination Desk',
    isSystem: true,
  },
  {
    id: 'tpl-user-removed',
    name: 'User Access Removed',
    subject: 'Access Removed — SPM-NIWAS Task & Project Management Portal',
    body: 'Dear {{name}},\n\nYour access to the SPM-NIWAS Task & Project Management Portal ({{email}}) has been removed by the workspace administrator.\n\nIf you believe this was done in error or need access restored, please contact the SPM-NIWAS Coordination Desk.\n\nRegards,\nSPM-NIWAS Coordination Desk',
    isSystem: true,
  },
  {
    id: 'tpl-assignment',
    name: 'Task / Project Assignment',
    subject: 'New Assignment: {{title}} — SPM-NIWAS',
    body: 'Dear {{name}},\n\nYou have been designated as the Nodal Officer for "{{title}}".\n\nPlease log in to review scope details, target dates, and supporting documents:\n{{loginUrl}}\n\nRegards,\nSPM-NIWAS Coordination Desk',
    isSystem: false,
  },
  {
    id: 'tpl-reminder',
    name: 'Status Update Reminder',
    subject: 'Action Required: Status Update for {{title}}',
    body: 'Dear {{name}},\n\nThis is a gentle reminder to update the progress status and upload any latest supporting documents for "{{title}}" on the SPM-NIWAS portal.\n\nPortal Link: {{loginUrl}}\n\nRegards,\nSPM-NIWAS Coordination Desk',
    isSystem: false,
  },
];

export const EMAIL_TRIGGERS_CATALOG: EmailTriggerSpec[] = [
  {
    event: 'New User Added',
    description: 'Fires automatically when an Admin or Super Admin creates a new workspace user.',
    location: 'Users & Permissions → Add User',
    recipient: 'Newly Added User',
    mode: 'Automatic',
    templateId: 'tpl-welcome',
    subjectLabel: 'Welcome Email',
  },
  {
    event: 'Tasklet Access Granted',
    description: 'Fires automatically when Super Admin enables the Tasklet checkbox for a member.',
    location: 'Users & Permissions → Tasklet Tab',
    recipient: 'Enabled User',
    mode: 'Automatic',
    templateId: 'tpl-tasklet-access',
    subjectLabel: 'Tasklet Feature Access Granted',
  },
  {
    event: 'User Removed from Workspace',
    description: 'Fires automatically when an Admin or Super Admin removes a user from the portal.',
    location: 'Users & Permissions → All Users → Remove',
    recipient: 'Removed User',
    mode: 'Automatic',
    templateId: 'tpl-user-removed',
    subjectLabel: 'User Access Removed',
  },
  {
    event: 'New Task Created (Nodal & Reporting)',
    description:
      'Fires on task creation—instructing the Nodal to fill up details immediately and intimating the Reporting officer.',
    location: 'Dashboard / Tasks → Add Task',
    recipient: 'Assigned Nodal & Reporting Officer',
    mode: 'Automatic',
    templateId: null,
    subjectLabel: 'Action Required: Assigned as Task Nodal / Intimation',
  },
  {
    event: 'New Project Created (Nodal & Reporting)',
    description:
      'Fires on project creation—instructing the Nodal to fill up details immediately and intimating the Reporting officer.',
    location: 'Dashboard / Projects → Add Project',
    recipient: 'Assigned Nodal & Reporting Officer',
    mode: 'Automatic',
    templateId: null,
    subjectLabel: 'Action Required: Assigned as Project Nodal / Intimation',
  },
  {
    event: 'Email Engine Connection Test',
    description: 'Dispatches a verification message to confirm Google Apps Script Web App delivery.',
    location: 'Email & AI Inbox → Email Engine → Send Test Email',
    recipient: 'Current Logged-in User',
    mode: 'Manual',
    templateId: null,
    subjectLabel: 'Test Email — SPM-NIWAS Coordination Portal',
  },
  {
    event: 'Custom Template Dispatch',
    description:
      'Available for custom assignment or status reminder notifications configured in templates.',
    location: 'Email & AI Inbox → Email Templates',
    recipient: 'Target Officer',
    mode: 'Manual / Configurable',
    templateId: 'tpl-assignment',
    subjectLabel: 'Task / Project Assignment & Reminders',
  },
];
