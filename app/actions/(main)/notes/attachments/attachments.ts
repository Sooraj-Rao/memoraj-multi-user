"use server";

import {
  getDriveClient,
  getSavedMediaFolder,
  type MediaOwner,
} from "@/app/lib/(main)/notes/drive/google-drive";
import { requireCurrentUserId } from "@/app/lib/shared/auth/current-user";
import { Readable } from "node:stream";

export type Attachment = {
  fileId: string;
  fileName: string;
  mimeType?: string;
  size?: number;
  webViewLink?: string;
};

export const UploadAttachment = async (
  formData: FormData,
  owner: MediaOwner = "Notes",
): Promise<{
  success: boolean;
  message: string;
  attachment?: Attachment;
}> => {
  try {
    const userId = await requireCurrentUserId();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return {
        success: false,
        message: "No file provided.",
      };
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const drive = getDriveClient();
    const folderId = await getSavedMediaFolder(drive, owner, userId);

    const upload = await drive.files.create({
      requestBody: {
        name: file.name,
        parents: [folderId],
      },
      media: {
        mimeType: file.type || "application/octet-stream",
        body: Readable.from(buffer),
      },
      fields: "id, name, mimeType, size, webViewLink",
    });

    if (!upload.data.id) {
      return {
        success: false,
        message: "Upload failed — no file ID returned.",
      };
    }

    const attachment: Attachment = {
      fileId: upload.data.id,
      fileName: upload.data.name || file.name,
      mimeType: upload.data.mimeType || file.type || undefined,
      size: upload.data.size
        ? Number(upload.data.size)
        : file.size || undefined,
      webViewLink: upload.data.webViewLink || undefined,
    };

    return {
      success: true,
      message: "File uploaded.",
      attachment,
    };
  } catch (error) {
    console.error("UploadAttachment failed:", error);

    return {
      success: false,
      message: "Failed to upload file to Drive.",
    };
  }
};
