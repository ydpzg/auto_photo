import { NextResponse } from "next/server";
import { z } from "zod";
import { parseWithOptionalLlm, parseByRules } from "@/lib/parser";

export const runtime = "nodejs";

const bodySchema = z.object({
  text: z.string().min(1).max(3000),
  source: z.enum(["text", "voice", "screenshot"]).default("text")
});

export async function POST(request: Request) {
  try {
    const url = new URL(request.url);
    if (url.searchParams.get("mode") === "rules") {
      const body = bodySchema.parse({ text: url.searchParams.get("text") ?? "" });
      return NextResponse.json(parseByRules(body.text));
    }
    const body = bodySchema.parse(await request.json());
    const result = await parseWithOptionalLlm(body.text);
    return NextResponse.json({ ...result, inputSource: body.source });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "识别要求失败" },
      { status: 400 }
    );
  }
}
