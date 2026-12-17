import { NextResponse } from "next/server";
import { isIP } from "node:net";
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
    const forwardedIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
    const ipAddress = isIP(forwardedIp) ? forwardedIp : null;
    await recordAnalyticsEvent({
      visitor_id: body.visitorId,
      event_name: body.name,
      properties: {
        ...body.properties,
        ip_address: ipAddress,
        country_code: readGeoHeader(request, "x-vercel-ip-country", 2),
        region_code: readGeoHeader(request, "x-vercel-ip-country-region", 12),
        city: readGeoHeader(request, "x-vercel-ip-city", 120),
        network_info_version: "vercel_headers_v1"
      },
      created_at: new Date().toISOString()
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "统计记录失败" }, { status: 400 });
  }
}

function readGeoHeader(request: Request, name: string, maxLength: number): string | null {
  const value = request.headers.get(name)?.trim();
  if (!value) return null;
  try {
    return decodeURIComponent(value).replace(/[\u0000-\u001f\u007f]/g, "").slice(0, maxLength) || null;
  } catch {
    return value.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, maxLength) || null;
  }
}
