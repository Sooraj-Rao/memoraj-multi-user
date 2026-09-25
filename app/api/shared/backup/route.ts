import { BackupData } from "@/app/actions/shared/backup/backup-req";
import { CleanupCompletedTodos } from "@/app/actions/(main)/todos/cleanup/cleanup-completed-todos";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const authHeader = request.headers.get("authorization");

    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized",
        },
        { status: 401 },
      );
    }

    const token = authHeader.slice(7);

    if (
      !process.env.BACKUP_SECRET ||
      token !== process.env.BACKUP_SECRET
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized",
        },
        { status: 401 },
      );
    }

    const cleanupResult = await CleanupCompletedTodos();

    const backupResult = await BackupData();

    return NextResponse.json(
      {
        success: cleanupResult.success && backupResult.success,
        message: "Cron job completed.",
        cleanup: cleanupResult,
        backup: backupResult,
      },
      {
        status:
          cleanupResult.success && backupResult.success ? 200 : 500,
      },
    );
  } catch (error) {
    console.error("Cron job error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Cron job failed.",
      },
      { status: 500 },
    );
  }
}