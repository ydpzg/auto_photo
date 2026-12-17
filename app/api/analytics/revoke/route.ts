import { NextResponse } from "next/server";
import { z } from "zod";
import { revokeAnalyticsConsent, usingDatabase } from "@/lib/store";

export const runtime = "nodejs";

const bodySchema = z.object({ visitorId: z.string().uuid() });

export async function POST(request: Request) {
  try {
    const body = bodySchema.parse(await request.json());
    if (usingDatabase()) await revokeAnalyticsConsent(body.visitorId);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "撤回统计授权失败，请稍后重试。" }, { status: 400 });
  }
}
