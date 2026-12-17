import { NextResponse } from "next/server";
import { deleteExpiredAnalyticsEvents, usingDatabase } from "@/lib/store";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!usingDatabase()) return NextResponse.json({ error: "Database is not configured" }, { status: 503 });

  try {
    await deleteExpiredAnalyticsEvents();
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Analytics cleanup failed" }, { status: 500 });
  }
}
