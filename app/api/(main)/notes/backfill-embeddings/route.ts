import { BackfillEmbeddings } from "@/app/actions/(main)/notes/main/info";
import { getCurrentUserId } from "@/app/lib/shared/auth/current-user";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  // Middleware already requires a session for this path; this check is
  // defense in depth and gives a clean 401 instead of falling through.
  const userId = await getCurrentUserId();

  if (!userId) {
    return NextResponse.json(
      { success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  // Scoped to the current user's own notes only — see BackfillEmbeddings.
  const result = await BackfillEmbeddings();

  return NextResponse.json(result, { status: result.success ? 200 : 500 });
}
