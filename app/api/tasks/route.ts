import { NextResponse } from "next/server";
import { z } from "zod";
import { createTask } from "@/lib/store";

export const runtime = "nodejs";

const bodySchema = z.object({
  inputType: z.enum(["text", "voice", "screenshot", "manual"]),
  visitorId: z.string().uuid().nullable().optional(),
  rawText: z.string().max(3000).nullable().optional(),
  spec: z.record(z.string(), z.unknown()),
  resultMeta: z.record(z.string(), z.unknown()).default({})
});

export async function POST(request: Request) {
  try {
    const body = bodySchema.parse(await request.json());
    const task = await createTask({
      id: crypto.randomUUID(),
      visitor_id: body.visitorId ?? null,
      input_type: body.inputType,
      raw_text: body.rawText ?? null,
      spec_json: body.spec,
      status: "ready",
      result_meta: body.resultMeta
    });
    return NextResponse.json({ task });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "创建任务失败" },
      { status: 400 }
    );
  }
}
