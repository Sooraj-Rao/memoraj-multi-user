import { ProcessDueTodoReminders } from "@/app/actions/(main)/todos/reminders/reminders";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");

  if (!authHeader?.startsWith("Bearer ")) {
    return NextResponse.json(
      { success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  const token = authHeader.slice(7);

  if (!process.env.BACKUP_SECRET || token !== process.env.BACKUP_SECRET) {
    return NextResponse.json(
      { success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  try {
    const result = await ProcessDueTodoReminders();
    return NextResponse.json(result);
  } catch (error) {
    console.error("Todo reminder cron error:", error);

    return NextResponse.json(
      { success: false, message: "Todo reminder processing failed." },
      { status: 500 },
    );
  }
}
