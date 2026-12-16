import { NextResponse } from "next/server";
import { z } from "zod";
import { recordAnalyticsEvent, usingDatabase } from "@/lib/store";

export const runtime = "nodejs";

const eventNames = ["page_view", "spec_parse_success", "spec_parse_failure", "ocr_success", "ocr_failure", "photo_generate_start", "photo_generate_success", "photo_generate_failure", "photo_download", "feedback_submit"] as const;
const allowedProperties = new Set(["path", "source", "issue", "confidence"]);
const bodySchema = z.object({
  visitorId: z.string().uuid(),
  name: z.enum(eventNames),
  properties: z.record(z.string(), z.union([z.string().max(120), z.number().finite(), z.boolean(), z.null()])).default({}).refine(
    (properties) => Object.keys(properties).length <= 4 && Object.keys(properties).every((key) => allowedProperties.has(key)),
    "Unsupported analytics properties"
  )
});

export async function POST(request: Request) {
  try {
    if (!usingDatabase()) return NextResponse.json({ ok: true, stored: false });
    const body = bodySchema.parse(await request.json());
    await recordAnalyticsEvent({ visitor_id: body.visitorId, event_name: body.name, properties: body.properties, created_at: new Date().toISOString() });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "统计记录失败" }, { status: 400 });
  }
}
