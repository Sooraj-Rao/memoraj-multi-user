"use server";

import Info from "@/app/db/schemas/notes/info-schema";
import { buildEmbeddingSource, embedText } from "@/app/lib/(main)/notes/ai/gemini/embeddings/embeddings";
import { UploadAttachment, type Attachment } from "../attachments/attachments";
import { connectDB } from "@/app/db/mongo";
import { requireCurrentUserId } from "@/app/lib/shared/auth/current-user";
import {
  getDriveClient,
  moveMediaToDeleted,
  moveMediaToSaved,
} from "@/app/lib/(main)/notes/drive/google-drive";

const generateAndStoreEmbedding = async (
  userId: string,
  id: string,
  note: { name?: string; desc?: string; tags?: string[] },
) => {
  try {
    const source = buildEmbeddingSource(note);
    const embedding = await embedText(source);

    if (!embedding) {
      await Info.findOneAndUpdate(
        { _id: id, userId },
        {
          embeddingError: true,
          $unset: { embedding: "", embeddingUpdatedAt: "" },
        },
      );
      return;
    }

    await Info.findOneAndUpdate(
      { _id: id, userId },
      {
        embedding,
        embeddingUpdatedAt: new Date(),
        $unset: { embeddingError: "" },
      },
    );
  } catch (error) {
    console.error("generateAndStoreEmbedding failed:", error);
    try {
      await Info.findOneAndUpdate({ _id: id, userId }, { embeddingError: true });
    } catch (innerError) {
      console.error("Failed to flag embeddingError:", innerError);
    }
  }
};

export const SaveDataInfo = async ({
  name,
  desc,
  tags,
  category,
  attachments,
  reminderAt,
  newFiles,
}: {
  name: string;
  desc: string;
  tags: string[];
  category?: string;
  attachments?: Attachment[];
  reminderAt?: string | Date | null;
  newFiles?: File[];
}) => {
  const uploadedAttachments: Attachment[] = [];
  let userId: string | null = null;

  try {
    userId = await requireCurrentUserId();
    await connectDB();

    // New files stay in the browser until Submit. Only now do we put them in
    // Drive, so cancelled/removed files can never become orphaned media.
    for (const file of newFiles || []) {
      const formData = new FormData();
      formData.append("file", file);

      const result = await UploadAttachment(formData, "Notes");

      if (!result.success || !result.attachment) {
        throw new Error(result.message || `Failed to upload ${file.name}`);
      }

      uploadedAttachments.push(result.attachment);
    }

    const created = await Info.create({
      userId,
      name,
      desc,
      tags,
      category: category?.trim() || "Notes",
      attachments: [...(attachments || []), ...uploadedAttachments],
      reminderAt: reminderAt ? new Date(reminderAt) : null,
      reminderSent: false,
      reminderEmailSent: false,
    });

    await generateAndStoreEmbedding(userId, created._id.toString(), {
      name,
      desc,
      tags,
    });

    return {
      success: true,
      message: "Data Saved.",
    };
  } catch (error: any) {
    // If the DB create or a later upload failed, newly uploaded files do not
    // belong in Saved. Move them to Deleted instead of leaving orphans.
    if (uploadedAttachments.length > 0 && userId) {
      try {
        const drive = getDriveClient();

        for (const attachment of uploadedAttachments) {
          await moveMediaToDeleted(drive, attachment.fileId, "Notes", userId);
        }
      } catch (cleanupError) {
        console.error(
          "Failed to move newly uploaded Note attachments to Deleted after save failure:",
          cleanupError,
        );
      }
    }

    console.log(error);

    if (error.code === 11000) {
      return {
        success: false,
        message: "This URL already exists.",
      };
    }

    return {
      success: false,
      message: "Failed to save Data.",
    };
  }
};

export const FetchDataInfo = async () => {
  try {
    const userId = await requireCurrentUserId();
    await connectDB();
    const res = await Info.find({ userId }).lean();

    const data = JSON.parse(JSON.stringify(res)).map(
      (item: {
        category?: string;
        attachments?: Attachment[];
        reminderAt?: string | null;
        reminderSent?: boolean;
      }) => ({
        ...item,
        category: item.category || "Notes",
        attachments: item.attachments || [],
        reminderAt: item.reminderAt || null,
        reminderSent: Boolean(item.reminderSent),
      }),
    );
    // @ts-ignore
    const uniqueTags: string[] = [
      ...new Set(data.flatMap((item: { tags: any }) => item.tags || [])),
    ];

    return {
      success: true,
      data: data,
      tags: uniqueTags,
    };
  } catch (error) {
    console.error(error);
    return {
      success: false,
      data: [],
      tags: [],
    };
  }
};

export const DeleteDataInfo = async (id: string) => {
  try {
    if (!id) {
      return {
        success: false,
        message: "Data not found",
      };
    }
    const userId = await requireCurrentUserId();
    await connectDB();

    const note = await Info.findOne({ _id: id, userId })
      .select("attachments")
      .lean();

    if (!note) {
      return {
        success: false,
        message: "Data not found",
      };
    }

    const attachments = note.attachments || [];

    if (attachments.length > 0) {
      const drive = getDriveClient();

      for (const attachment of attachments) {
        await moveMediaToDeleted(drive, attachment.fileId, "Notes", userId);
      }
    }

    await Info.findOneAndDelete({ _id: id, userId });

    return {
      success: true,
      message: "Data deleted",
    };
  } catch (error) {
    console.log(error);
    return {
      success: false,
      message: "Failed to delete data.",
    };
  }
};

export const FavoriteDataInfo = async (id: string, val: boolean) => {
  try {
    if (!id) {
      return {
        success: false,
        message: "Data not found",
      };
    }

    const userId = await requireCurrentUserId();
    await connectDB();

    if (val) {
      const lastPinned = await Info.findOne({
        userId,
        favorite: { $ne: null },
      })
        .sort({ favorite: -1 })
        .select("favorite")
        .lean();

      const nextPosition =
        typeof lastPinned?.favorite === "number" ? lastPinned.favorite + 1 : 1;

      await Info.findOneAndUpdate(
        { _id: id, userId },
        { favorite: nextPosition },
      );
    } else {
      await Info.findOneAndUpdate({ _id: id, userId }, { favorite: null });

      const pinned = await Info.find({
        userId,
        favorite: { $ne: null },
      })
        .sort({ favorite: 1 })
        .select("_id favorite")
        .lean();

      await Promise.all(
        pinned.map((note, index) =>
          Info.findOneAndUpdate(
            { _id: note._id, userId },
            { favorite: index + 1 },
          ),
        ),
      );
    }

    return {
      success: true,
      message: "Favorite Updated",
    };
  } catch (error) {
    console.log(error);

    return {
      success: false,
      message: "Failed to favorite data.",
    };
  }
};

export const ReorderPinnedNotes = async (orderedIds: string[]) => {
  try {
    const userId = await requireCurrentUserId();
    await connectDB();

    if (!Array.isArray(orderedIds)) {
      return {
        success: false,
        message: "Invalid pinned order.",
      };
    }

    await Promise.all(
      orderedIds.map((id, index) =>
        Info.findOneAndUpdate({ _id: id, userId }, { favorite: index + 1 }),
      ),
    );

    return {
      success: true,
      message: "Pinned order updated.",
    };
  } catch (error) {
    console.log(error);

    return {
      success: false,
      message: "Failed to update pinned order.",
    };
  }
};

// Backfills embeddings only for the current user's own notes. This used to
// be an admin-only, all-users operation; now that notes are user-owned, it
// must never touch another user's data.
export const BackfillEmbeddings = async () => {
  try {
    const userId = await requireCurrentUserId();
    await connectDB();

    const pending = await Info.find({
      userId,
      $or: [
        { embedding: { $exists: false } },
        { embedding: { $size: 0 } },
        { embeddingError: true },
      ],
    })
      .select("+embedding +embeddingError name desc tags")
      .lean();

    let succeeded = 0;
    let failed = 0;

    for (const note of pending as any[]) {
      const before = failed;
      await generateAndStoreEmbedding(userId, note._id.toString(), {
        name: note.name,
        desc: note.desc,
        tags: note.tags,
      });
      const after = await Info.findOne({ _id: note._id, userId })
        .select("+embeddingError")
        .lean();
      if ((after as any)?.embeddingError) {
        failed = before + 1;
      } else {
        succeeded += 1;
      }
    }

    return {
      success: true,
      message: `Backfill complete: ${succeeded} embedded, ${failed} failed, ${pending.length} total processed.`,
      succeeded,
      failed,
      total: pending.length,
    };
  } catch (error) {
    console.error(error);
    return {
      success: false,
      message: "Backfill failed to run.",
      succeeded: 0,
      failed: 0,
      total: 0,
    };
  }
};

export const UpdateDatasInfo = async (
  id: string,
  val: {
    name: string;
    desc: string;
    tags: string[];
    category?: string;
    attachments?: Attachment[];
    reminderAt?: string | Date | null;
    newFiles?: File[];
  },
) => {
  const movedAttachments: Attachment[] = [];
  const uploadedAttachments: Attachment[] = [];

  try {
    if (!id) {
      return {
        success: false,
        message: "Data not found",
      };
    }

    const userId = await requireCurrentUserId();
    await connectDB();

    const existing = await Info.findOne({ _id: id, userId })
      .select("attachments")
      .lean();

    if (!existing) {
      return {
        success: false,
        message: "Data not found",
      };
    }

    const nextAttachments = val.attachments || [];
    const nextIds = new Set(
      nextAttachments.map((attachment) => attachment.fileId),
    );

    const removedAttachments = (
      (existing.attachments || []) as Attachment[]
    ).filter((attachment) => !nextIds.has(attachment.fileId));

    const drive =
      removedAttachments.length > 0 || (val.newFiles || []).length > 0
        ? getDriveClient()
        : null;

    try {
      // Move removed existing media first. If anything later fails, restore it.
      if (drive) {
        for (const attachment of removedAttachments) {
          await moveMediaToDeleted(drive, attachment.fileId, "Notes", userId);
          movedAttachments.push(attachment);
        }
      }

      // New files only reach Drive when the user actually submits the edit.
      for (const file of val.newFiles || []) {
        const formData = new FormData();
        formData.append("file", file);

        const result = await UploadAttachment(formData, "Notes");

        if (!result.success || !result.attachment) {
          throw new Error(result.message || `Failed to upload ${file.name}`);
        }

        uploadedAttachments.push(result.attachment);
      }

      const updated = await Info.findOneAndUpdate(
        { _id: id, userId },
        {
          name: val.name,
          desc: val.desc,
          tags: val.tags,
          category: val.category?.trim() || "Notes",
          attachments: [...nextAttachments, ...uploadedAttachments],
          reminderAt: val.reminderAt ? new Date(val.reminderAt) : null,
          reminderSent: false,
          reminderEmailSent: false,
        },
        { returnDocument: "after" },
      );

      if (!updated) {
        throw new Error("Data not found");
      }
    } catch (updateError) {
      if (drive && uploadedAttachments.length > 0) {
        for (const attachment of uploadedAttachments) {
          try {
            await moveMediaToDeleted(drive, attachment.fileId, "Notes", userId);
          } catch (cleanupError) {
            console.error(
              "Failed to move newly uploaded Note attachment to Deleted after update failure:",
              cleanupError,
            );
          }
        }
      }

      if (drive && movedAttachments.length > 0) {
        for (const attachment of movedAttachments) {
          try {
            await moveMediaToSaved(drive, attachment.fileId, "Notes", userId);
          } catch (rollbackError) {
            console.error(
              "Failed to restore removed Note attachment after update failure:",
              rollbackError,
            );
          }
        }
      }

      throw updateError;
    }

    await generateAndStoreEmbedding(userId, id, val);

    return {
      success: true,
      message: "Data Updated",
    };
  } catch (error) {
    console.log(error);
    return {
      success: false,
      message: "Failed to update data.",
    };
  }
};
