"use server";

import { connectDB } from "@/app/db/mongo";
import infoSchema from "@/app/db/schemas/notes/info-schema";
import Todo from "@/app/db/schemas/todos/todo-schema";
import User from "@/app/db/schemas/auth/user-schema";
import { requireCurrentUserId } from "@/app/lib/shared/auth/current-user";
import {
  getDriveClient,
  getNotesBackupFolder,
  getTodosBackupFolder,
} from "@/app/lib/(main)/notes/drive/google-drive";

const MAX_BACKUPS = 3;

export type BackupInfo = {
  id: string;
  name: string;
  modifiedTime?: string;
};

const getBackupFiles = async (
  drive: ReturnType<typeof getDriveClient>,
  folderId: string,
  prefix: string,
) => {
  const response = await drive.files.list({
    q: `'${folderId}' in parents and trashed = false and name contains '${prefix}'`,
    fields: "files(id, name, modifiedTime, createdTime)",
    orderBy: "createdTime asc",
    pageSize: 100,
  });

  return response.data.files || [];
};

const cleanupBackups = async (
  drive: ReturnType<typeof getDriveClient>,
  folderId: string,
  prefix: string,
) => {
  const backups = await getBackupFiles(drive, folderId, prefix);

  if (backups.length <= MAX_BACKUPS) {
    return;
  }

  const backupsToDelete = backups.slice(0, backups.length - MAX_BACKUPS);

  await Promise.all(
    backupsToDelete
      .filter((file) => file.id)
      .map((file) =>
        drive.files.delete({
          fileId: file.id!,
        }),
      ),
  );
};

const createTimestamp = () => {
  const now = new Date();

  return (
    [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-") +
    "-" +
    [
      String(now.getHours()).padStart(2, "0"),
      String(now.getMinutes()).padStart(2, "0"),
      String(now.getSeconds()).padStart(2, "0"),
    ].join("")
  );
};

// Backs up exactly one user's Notes and Todos to that user's own Drive
// backup folder (Users/{userId}/Backups/...). Never mixes data across users
// and never reads or writes another user's folder.
const backupForUser = async (
  drive: ReturnType<typeof getDriveClient>,
  userId: string,
): Promise<{
  success: boolean;
  message: string;
  count?: number;
  files?: { notes: BackupInfo; todos: BackupInfo };
}> => {
  try {
    const [notes, todos] = await Promise.all([
      infoSchema.find({ userId }).lean(),
      Todo.find({ userId }).lean(),
    ]);

    const exportedAt = new Date().toISOString();
    const timestamp = createTimestamp();

    const notesJson = JSON.stringify(
      { exportedAt, count: notes.length, data: notes },
      null,
      2,
    );
    const todosJson = JSON.stringify(
      { exportedAt, count: todos.length, data: todos },
      null,
      2,
    );

    const [notesFolderId, todosFolderId] = await Promise.all([
      getNotesBackupFolder(drive, userId),
      getTodosBackupFolder(drive, userId),
    ]);

    const notesFileName = `notes-backup-${timestamp}.json`;
    const todosFileName = `todos-backup-${timestamp}.json`;

    const [notesUpload, todosUpload] = await Promise.all([
      drive.files.create({
        requestBody: {
          name: notesFileName,
          parents: [notesFolderId],
          mimeType: "application/json",
        },
        media: { mimeType: "application/json", body: notesJson },
        fields: "id, name, modifiedTime",
      }),
      drive.files.create({
        requestBody: {
          name: todosFileName,
          parents: [todosFolderId],
          mimeType: "application/json",
        },
        media: { mimeType: "application/json", body: todosJson },
        fields: "id, name, modifiedTime",
      }),
    ]);

    if (!notesUpload.data.id || !todosUpload.data.id) {
      return { success: false, message: "Backup upload failed." };
    }

    await Promise.all([
      cleanupBackups(drive, notesFolderId, "notes-backup-"),
      cleanupBackups(drive, todosFolderId, "todos-backup-"),
    ]);

    const notesFile: BackupInfo = {
      id: notesUpload.data.id,
      name: notesUpload.data.name || notesFileName,
      modifiedTime: notesUpload.data.modifiedTime || undefined,
    };
    const todosFile: BackupInfo = {
      id: todosUpload.data.id,
      name: todosUpload.data.name || todosFileName,
      modifiedTime: todosUpload.data.modifiedTime || undefined,
    };

    return {
      success: true,
      message: "Notes and todos backups uploaded successfully.",
      count: notes.length + todos.length,
      files: { notes: notesFile, todos: todosFile },
    };
  } catch (error) {
    console.error(`Backup error for user ${userId}:`, error);
    return { success: false, message: "Backup failed." };
  }
};

// System-wide cron entry point: backs up every user's data, one user's
// Notes/Todos at a time, each into that user's own Drive folder.
export const BackupData = async (): Promise<{
  success: boolean;
  message: string;
  perUser?: Array<{ userId: string; success: boolean; count?: number }>;
}> => {
  try {
    await connectDB();

    const drive = getDriveClient();
    const users = await User.find().select("_id").lean();

    const results = [];
    for (const user of users) {
      const userId = String(user._id);
      const result = await backupForUser(drive, userId);
      results.push({ userId, success: result.success, count: result.count });
    }

    const allSucceeded = results.every((r) => r.success);

    return {
      success: allSucceeded,
      message: allSucceeded
        ? `Backed up ${results.length} user${results.length === 1 ? "" : "s"}.`
        : "Some user backups failed.",
      perUser: results,
    };
  } catch (error) {
    console.error("Backup error:", error);

    return {
      success: false,
      message: "Backup failed.",
    };
  }
};

// Manual backup triggered from Settings by the signed-in user — backs up
// only that user's own data.
export const BackupMyData = async (): Promise<{
  success: boolean;
  message: string;
  count?: number;
}> => {
  try {
    const userId = await requireCurrentUserId();
    await connectDB();

    const drive = getDriveClient();
    const result = await backupForUser(drive, userId);

    return {
      success: result.success,
      message: result.message,
      count: result.count,
    };
  } catch (error) {
    console.error("BackupMyData error:", error);
    return { success: false, message: "Backup failed." };
  }
};

export const GetLastBackup = async (): Promise<{
  success: boolean;
  message: string;
  backup?: BackupInfo;
}> => {
  try {
    const userId = await requireCurrentUserId();
    const drive = getDriveClient();
    const folderId = await getNotesBackupFolder(drive, userId);

    const response = await drive.files.list({
      q: `'${folderId}' in parents and trashed = false and name contains 'notes-backup-'`,
      fields: "files(id, name, modifiedTime, createdTime)",
      orderBy: "createdTime desc",
      pageSize: 1,
    });

    const latest = response.data.files?.[0];

    if (!latest?.id) {
      return {
        success: true,
        message: "No backup found.",
      };
    }

    return {
      success: true,
      message: "Last backup found.",
      backup: {
        id: latest.id,
        name: latest.name || "Backup",
        modifiedTime: latest.modifiedTime || latest.createdTime || undefined,
      },
    };
  } catch (error) {
    console.error("GetLastBackup error:", error);

    return {
      success: false,
      message: "Failed to fetch backup information.",
    };
  }
};
