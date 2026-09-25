import { google, drive_v3 } from "googleapis";

const APP_FOLDER_NAME = "MemoRaj";
const USERS_FOLDER_NAME = "Users";
const BACKUPS_FOLDER_NAME = "Backups";
const NOTES_BACKUPS_FOLDER_NAME = "Notes";
const TODOS_BACKUPS_FOLDER_NAME = "Todos";
const MEDIA_FOLDER_NAME = "Media";
const SAVED_MEDIA_FOLDER_NAME = "Saved";
const DELETED_MEDIA_FOLDER_NAME = "Deleted";

export type MediaOwner = "Notes" | "Todos";

// This app talks to Google Drive through a single, server-side service
// account/refresh token (one Drive, configured once via env vars) rather
// than a separate OAuth connection per user — that keeps the architecture
// simple, as requested. Multi-user isolation on Drive is achieved instead by
// namespacing every folder this app creates under Users/{userId}/..., and,
// more importantly, by the fact that the app never looks anything up on
// Drive by a client-supplied path — every read/download is gated by a
// server-side ownership check against MongoDB first (see the attachments
// route and backup actions).
export const getDriveClient = (): drive_v3.Drive => {
  const auth = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
  );

  auth.setCredentials({
    refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
  });

  return google.drive({
    version: "v3",
    auth,
  });
};

const escapeDriveQueryValue = (value: string) => {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
};

const findFolder = async (
  drive: drive_v3.Drive,
  folderName: string,
  parentId: string,
): Promise<string | null> => {
  const safeName = escapeDriveQueryValue(folderName);

  const response = await drive.files.list({
    q: `'${parentId}' in parents and name = '${safeName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
    fields: "files(id, name)",
    pageSize: 10,
  });

  return response.data.files?.[0]?.id || null;
};

const createFolder = async (
  drive: drive_v3.Drive,
  folderName: string,
  parentId: string,
): Promise<string> => {
  const response = await drive.files.create({
    requestBody: {
      name: folderName,
      mimeType: "application/vnd.google-apps.folder",
      parents: [parentId],
    },
    fields: "id",
  });

  if (!response.data.id) {
    throw new Error(`Failed to create Drive folder: ${folderName}`);
  }

  return response.data.id;
};

export const getOrCreateFolder = async (
  drive: drive_v3.Drive,
  folderName: string,
  parentId = "root",
): Promise<string> => {
  const existing = await findFolder(drive, folderName, parentId);

  if (existing) {
    return existing;
  }

  return createFolder(drive, folderName, parentId);
};

export const getAppFolder = async (drive: drive_v3.Drive): Promise<string> => {
  return getOrCreateFolder(drive, APP_FOLDER_NAME);
};

const getUserFolder = async (
  drive: drive_v3.Drive,
  userId: string,
): Promise<string> => {
  const appFolderId = await getAppFolder(drive);
  const usersFolderId = await getOrCreateFolder(
    drive,
    USERS_FOLDER_NAME,
    appFolderId,
  );
  return getOrCreateFolder(drive, userId, usersFolderId);
};

export const getBackupFolder = async (
  drive: drive_v3.Drive,
  userId: string,
): Promise<string> => {
  const userFolderId = await getUserFolder(drive, userId);
  return getOrCreateFolder(drive, BACKUPS_FOLDER_NAME, userFolderId);
};

export const getNotesBackupFolder = async (
  drive: drive_v3.Drive,
  userId: string,
): Promise<string> => {
  const backupFolderId = await getBackupFolder(drive, userId);
  return getOrCreateFolder(drive, NOTES_BACKUPS_FOLDER_NAME, backupFolderId);
};

export const getTodosBackupFolder = async (
  drive: drive_v3.Drive,
  userId: string,
): Promise<string> => {
  const backupFolderId = await getBackupFolder(drive, userId);
  return getOrCreateFolder(drive, TODOS_BACKUPS_FOLDER_NAME, backupFolderId);
};

export const getMediaFolder = async (
  drive: drive_v3.Drive,
  userId: string,
): Promise<string> => {
  const userFolderId = await getUserFolder(drive, userId);
  return getOrCreateFolder(drive, MEDIA_FOLDER_NAME, userFolderId);
};

export const getSavedMediaFolder = async (
  drive: drive_v3.Drive,
  owner: MediaOwner,
  userId: string,
): Promise<string> => {
  const mediaFolderId = await getMediaFolder(drive, userId);
  const savedFolderId = await getOrCreateFolder(
    drive,
    SAVED_MEDIA_FOLDER_NAME,
    mediaFolderId,
  );

  return getOrCreateFolder(drive, owner, savedFolderId);
};

export const getDeletedMediaFolder = async (
  drive: drive_v3.Drive,
  owner: MediaOwner,
  userId: string,
): Promise<string> => {
  const mediaFolderId = await getMediaFolder(drive, userId);
  const deletedFolderId = await getOrCreateFolder(
    drive,
    DELETED_MEDIA_FOLDER_NAME,
    mediaFolderId,
  );

  return getOrCreateFolder(drive, owner, deletedFolderId);
};

export const moveMediaToDeleted = async (
  drive: drive_v3.Drive,
  fileId: string,
  owner: MediaOwner,
  userId: string,
): Promise<void> => {
  if (!fileId) return;

  const deletedFolderId = await getDeletedMediaFolder(drive, owner, userId);

  const file = await drive.files.get({
    fileId,
    fields: "id, parents, trashed",
  });

  if (file.data.trashed) return;

  const parents = file.data.parents || [];

  if (parents.includes(deletedFolderId)) {
    return;
  }

  await drive.files.update({
    fileId,
    addParents: deletedFolderId,
    removeParents: parents.length > 0 ? parents.join(",") : undefined,
    fields: "id, parents",
  });
};

export const moveMediaToSaved = async (
  drive: drive_v3.Drive,
  fileId: string,
  owner: MediaOwner,
  userId: string,
): Promise<void> => {
  if (!fileId) return;

  const savedFolderId = await getSavedMediaFolder(drive, owner, userId);

  const file = await drive.files.get({
    fileId,
    fields: "id, parents, trashed",
  });

  if (file.data.trashed) return;

  const parents = file.data.parents || [];

  if (parents.includes(savedFolderId)) {
    return;
  }

  await drive.files.update({
    fileId,
    addParents: savedFolderId,
    removeParents: parents.length > 0 ? parents.join(",") : undefined,
    fields: "id, parents",
  });
};
