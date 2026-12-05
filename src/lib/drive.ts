import { clearInMemoryDriveToken, getInMemoryDriveToken } from './firebase';

export class DriveAuthRequiredError extends Error {
  constructor(message = 'Google Drive authorization required. Please reconnect Google Drive.') {
    super(message);
    this.name = 'DriveAuthRequiredError';
  }
}

function requireToken(): string {
  const token = getInMemoryDriveToken();
  if (!token) {
    throw new DriveAuthRequiredError();
  }
  return token;
}

export interface VerifiedFolderInfo {
  id: string;
  name: string;
  mimeType: string;
}

export async function verifySharedDriveFolder(folderId: string): Promise<VerifiedFolderInfo> {
  const token = requireToken();
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folderId)}?fields=id,name,mimeType&supportsAllDrives=true`;
  const resp = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (resp.status === 401 || resp.status === 403) {
    if (resp.status === 401) clearInMemoryDriveToken();
    const errText = await resp.text().catch(() => '');
    if (resp.status === 401) {
      throw new DriveAuthRequiredError('Your Google Drive session expired. Please reconnect Google Drive.');
    }
    throw new Error(
      `Cannot access Google Drive folder (${resp.status}). Ensure your Google account has Editor access to this Shared Folder. ${errText}`
    );
  }

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`Unable to verify Google Drive folder (${resp.status}): ${errText}`);
  }

  const data = (await resp.json()) as VerifiedFolderInfo;
  if (data.mimeType !== 'application/vnd.google-apps.folder') {
    throw new Error(`The specified ID belongs to "${data.name}", which is not a Google Drive folder.`);
  }
  return data;
}

export interface UploadedDriveFile {
  driveFileId: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  webViewLink: string;
}

export async function uploadFileToSharedDrive(
  file: File,
  sharedFolderId: string
): Promise<UploadedDriveFile> {
  const token = requireToken();
  const metadata: { name: string; parents?: string[] } = {
    name: file.name,
  };
  if (sharedFolderId.trim()) {
    metadata.parents = [sharedFolderId.trim()];
  }

  const boundary = `niwas_drive_boundary_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const metadataPart =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n`;
  const fileHeaderPart =
    `--${boundary}\r\n` +
    `Content-Type: ${file.type || 'application/octet-stream'}\r\n\r\n`;
  const endPart = `\r\n--${boundary}--`;

  const bodyBlob = new Blob([metadataPart, fileHeaderPart, file, endPart]);

  const uploadUrl =
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,mimeType,size,webViewLink';

  const resp = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: bodyBlob,
  });

  if (resp.status === 401) {
    clearInMemoryDriveToken();
    throw new DriveAuthRequiredError('Your Google Drive session expired. Please reconnect and try again.');
  }

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`Google Drive upload failed (${resp.status}): ${errText.slice(0, 250)}`);
  }

  const created = (await resp.json()) as {
    id: string;
    name: string;
    mimeType?: string;
    size?: string;
    webViewLink?: string;
  };

  return {
    driveFileId: created.id,
    name: created.name || file.name,
    mimeType: created.mimeType || file.type || 'application/octet-stream',
    sizeBytes: Number(created.size || file.size || 0),
    webViewLink:
      created.webViewLink || `https://drive.google.com/file/d/${created.id}/view`,
  };
}

export async function fetchDriveFileArrayBuffer(driveFileId: string): Promise<ArrayBuffer> {
  const token = requireToken();
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFileId)}?alt=media&supportsAllDrives=true`;
  const resp = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (resp.status === 401) {
    clearInMemoryDriveToken();
    throw new DriveAuthRequiredError('Please reconnect Google Drive to preview this document.');
  }

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`Unable to load file from Google Drive (${resp.status}): ${errText.slice(0, 200)}`);
  }

  return resp.arrayBuffer();
}

export async function deleteDriveFile(driveFileId: string): Promise<void> {
  const token = getInMemoryDriveToken();
  if (!token) return;
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFileId)}?supportsAllDrives=true`;
  const resp = await fetch(url, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (resp.status === 401) {
    clearInMemoryDriveToken();
  }
}
