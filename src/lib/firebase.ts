import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  BOOTSTRAP_SUPER_ADMIN_EMAIL,
  DEFAULT_APPS_SCRIPT_CONFIG,
  INITIAL_EMAIL_TEMPLATES,
  SESSION_MAX_AGE_MS,
  SESSION_TIMESTAMP_KEY,
  WORKSPACE_TAG,
} from '../types/portal';
import { emailToDocId, formatTodayISO } from './utils';

export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive';

const app = initializeApp(firebaseConfig);
const dbId =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
  'ai-studio-a1866b1d-737f-4c2e-9510-c4614f6ebdbc';
export const db = getFirestore(app, dbId);
export const auth = getAuth(app);

// Configure GoogleAuthProvider with Google Drive scope for direct Shared Folder uploads
const googleProvider = new GoogleAuthProvider();
googleProvider.addScope(DRIVE_SCOPE);
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Strict in-memory Drive OAuth access token storage (never persisted to localStorage/sessionStorage)
let inMemoryDriveAccessToken: string | null = null;
let inMemoryTokenObtainedAt = 0;
const TOKEN_APPROX_TTL_MS = 50 * 60 * 1000;

export function getInMemoryDriveToken(): string | null {
  if (!inMemoryDriveAccessToken) return null;
  if (Date.now() - inMemoryTokenObtainedAt > TOKEN_APPROX_TTL_MS) {
    inMemoryDriveAccessToken = null;
    return null;
  }
  return inMemoryDriveAccessToken;
}

export function setInMemoryDriveToken(token: string | null): void {
  inMemoryDriveAccessToken = token;
  inMemoryTokenObtainedAt = token ? Date.now() : 0;
}

export function clearInMemoryDriveToken(): void {
  inMemoryDriveAccessToken = null;
  inMemoryTokenObtainedAt = 0;
}

export async function testFirestoreConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration: client is offline.');
    }
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function isSessionExpiredBySevenDayPolicy(firebaseUser: User): boolean {
  const lastSignInMs = firebaseUser?.metadata?.lastSignInTime
    ? new Date(firebaseUser.metadata.lastSignInTime).getTime()
    : 0;
  let storedLoginMs = 0;
  try {
    storedLoginMs = Number(window.localStorage?.getItem(SESSION_TIMESTAMP_KEY) || 0);
  } catch {
    // ignore storage errors
  }

  const effectiveLoginMs = Math.max(lastSignInMs || 0, storedLoginMs || 0);
  if (!effectiveLoginMs) {
    try {
      window.localStorage?.setItem(SESSION_TIMESTAMP_KEY, String(Date.now()));
    } catch {
      // ignore
    }
    return false;
  }
  return Date.now() - effectiveLoginMs > SESSION_MAX_AGE_MS;
}

export function recordFreshSevenDaySession(): void {
  try {
    window.localStorage?.setItem(SESSION_TIMESTAMP_KEY, String(Date.now()));
  } catch {
    // ignore
  }
}

export function clearSevenDaySessionTimestamp(): void {
  try {
    window.localStorage?.removeItem(SESSION_TIMESTAMP_KEY);
  } catch {
    // ignore
  }
}

export async function signInWithGooglePopup(): Promise<{ user: User; driveToken: string | null }> {
  await setPersistence(auth, browserLocalPersistence);
  const result = await signInWithPopup(auth, googleProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const driveToken = credential?.accessToken ?? null;
  if (driveToken) {
    setInMemoryDriveToken(driveToken);
  }
  recordFreshSevenDaySession();
  return { user: result.user, driveToken };
}

export async function reconnectGoogleDrivePopup(): Promise<string | null> {
  const driveProvider = new GoogleAuthProvider();
  driveProvider.addScope(DRIVE_SCOPE);
  if (auth.currentUser?.email) {
    driveProvider.setCustomParameters({
      login_hint: auth.currentUser.email,
      prompt: 'consent',
    });
  }
  const result = await signInWithPopup(auth, driveProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const driveToken = credential?.accessToken ?? null;
  if (driveToken) {
    setInMemoryDriveToken(driveToken);
  }
  return driveToken;
}

export async function signOutPortal(): Promise<void> {
  clearInMemoryDriveToken();
  clearSevenDaySessionTimestamp();
  await signOut(auth);
}

/**
 * Fresh-start bootstrap:
 * Runs ONLY when `director@spmniwas.in` logs in and core workspace docs do not yet exist.
 * Seeds only the Director Super Admin user record and default Email/Drive configuration & 5 templates.
 */
export async function ensureFreshWorkspaceBootstrap(firebaseUser: User): Promise<void> {
  const emailLower = (firebaseUser.email || '').trim().toLowerCase();
  if (emailLower !== BOOTSTRAP_SUPER_ADMIN_EMAIL || !firebaseUser.emailVerified) {
    return;
  }

  const directorId = emailToDocId(BOOTSTRAP_SUPER_ADMIN_EMAIL);
  const userRef = doc(db, 'users', directorId);
  const dirRef = doc(db, 'directory', directorId);
  const emailCfgRef = doc(db, 'settings', 'emailConfig');
  const driveCfgRef = doc(db, 'settings', 'driveConfig');
  const tplRef = doc(db, 'settings', 'emailTemplates');

  const [userSnap, dirSnap, emailSnap, driveSnap, tplSnap] = await Promise.all([
    getDoc(userRef),
    getDoc(dirRef),
    getDoc(emailCfgRef),
    getDoc(driveCfgRef),
    getDoc(tplRef),
  ]);

  const today = formatTodayISO();
  const batch = writeBatch(db);
  let hasWrites = false;

  if (!userSnap.exists()) {
    hasWrites = true;
    batch.set(userRef, {
      id: directorId,
      uid: firebaseUser.uid,
      name: firebaseUser.displayName?.trim() || 'Director SPM-NIWAS',
      email: BOOTSTRAP_SUPER_ADMIN_EMAIL,
      emailLower: BOOTSTRAP_SUPER_ADMIN_EMAIL,
      role: 'Super Admin',
      taskletEnabled: true,
      lastLogin: today,
      lastActive: today,
      usageHoursLast30Days: 0.5,
      workspaceTag: WORKSPACE_TAG,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  if (!dirSnap.exists()) {
    hasWrites = true;
    batch.set(dirRef, {
      id: directorId,
      name: firebaseUser.displayName?.trim() || 'Director SPM-NIWAS',
      role: 'Super Admin',
      taskletEnabled: true,
      workspaceTag: WORKSPACE_TAG,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  if (!emailSnap.exists()) {
    hasWrites = true;
    batch.set(emailCfgRef, {
      id: 'emailConfig',
      webAppUrl: DEFAULT_APPS_SCRIPT_CONFIG.webAppUrl,
      secretKey: DEFAULT_APPS_SCRIPT_CONFIG.secretKey,
      senderName: DEFAULT_APPS_SCRIPT_CONFIG.senderName,
      connectedInboxes: [],
      workspaceTag: WORKSPACE_TAG,
      updatedBy: firebaseUser.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  if (!driveSnap.exists()) {
    hasWrites = true;
    batch.set(driveCfgRef, {
      id: 'driveConfig',
      sharedFolderId: '',
      sharedFolderName: '',
      workspaceTag: WORKSPACE_TAG,
      updatedBy: firebaseUser.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  if (!tplSnap.exists()) {
    hasWrites = true;
    batch.set(tplRef, {
      id: 'emailTemplates',
      templates: INITIAL_EMAIL_TEMPLATES,
      workspaceTag: WORKSPACE_TAG,
      updatedBy: firebaseUser.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  if (hasWrites) {
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'workspace_bootstrap');
    }
  }
}
