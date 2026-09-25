import { getDriveClient } from "@/app/lib/(main)/notes/drive/google-drive";
import { getCurrentUserId } from "@/app/lib/shared/auth/current-user";
import { connectDB } from "@/app/db/mongo";
import Info from "@/app/db/schemas/notes/info-schema";
import Todo from "@/app/db/schemas/todos/todo-schema";
import { NextResponse } from "next/server";
import { Readable } from "node:stream";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ fileId: string }> },
) {
  const { fileId } = await params;
  const { searchParams } = new URL(request.url);
  const fileName = searchParams.get("name") || "attachment";
  const mimeType = searchParams.get("type") || "application/octet-stream";

  if (!fileId) {
    return NextResponse.json({ success: false, message: "Missing file ID" }, { status: 400 });
  }

  // The middleware already requires a session for this path, but we also
  // verify here (defense in depth) and, critically, verify OWNERSHIP: a
  // valid Drive fileId alone must never be enough to download a file —
  // it must belong to a Note or Todo owned by the requesting user.
  const userId = await getCurrentUserId();

  if (!userId) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    await connectDB();

    const [ownsViaNote, ownsViaTodo] = await Promise.all([
      Info.exists({ userId, "attachments.fileId": fileId }),
      Todo.exists({ userId, "attachments.fileId": fileId }),
    ]);

    if (!ownsViaNote && !ownsViaTodo) {
      return NextResponse.json(
        { success: false, message: "Attachment not found." },
        { status: 404 },
      );
    }

    const drive = getDriveClient();

    const driveResponse = await drive.files.get(
      { fileId, alt: "media" },
      { responseType: "stream" },
    );

    const nodeStream = driveResponse.data as unknown as Readable;
    const webStream = Readable.toWeb(nodeStream) as ReadableStream;

    return new NextResponse(webStream, {
      headers: {
        "Content-Type": mimeType,
        "Content-Disposition": `attachment; filename="${encodeURIComponent(fileName)}"`,
      },
    });
  } catch (error) {
    console.error("Attachment download failed:", error);
    return NextResponse.json(
      { success: false, message: "Failed to download attachment." },
      { status: 500 },
    );
  }
}
