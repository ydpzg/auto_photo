import { NextResponse } from "next/server";
import { z } from "zod";
import { createFeedback } from "@/lib/store";

export const runtime = "nodejs";

const bodySchema = z.object({
  visitorId: z.string().uuid().nullable(),
  taskId: z.string().uuid().nullable().optional(),
  rating: z.number().int().min(1).max(5),
  issueType: z.enum(["success", "spec", "crop", "background", "file_size", "download", "other"]),
  detail: z.string().trim().max(1000).nullable().optional()
});

export async function POST(request: Request) {
  try {
    const body = bodySchema.parse(await request.json());
    await createFeedback({ visitor_id: body.visitorId, task_id: body.taskId ?? null, rating: body.rating, issue_type: body.issueType, detail: body.detail || null });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "反馈暂时未能提交，请稍后再试。" }, { status: 400 });
  }
}
