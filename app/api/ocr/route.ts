import { NextResponse } from "next/server";
import { recognizeText } from "@/lib/tencent";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!process.env.TENCENTCLOUD_SECRET_ID || !process.env.TENCENTCLOUD_SECRET_KEY) {
    return NextResponse.json(
      { error: "截图识别暂未配置，请直接粘贴截图里的要求文字。" },
      { status: 503 }
    );
  }
  try {
    const form = await request.formData();
    const image = form.get("image");
    if (!(image instanceof File)) {
      return NextResponse.json({ error: "请上传截图" }, { status: 400 });
    }
    if (image.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: "截图请小于 5MB" }, { status: 413 });
    }
    const base64 = Buffer.from(await image.arrayBuffer()).toString("base64");
    const text = await recognizeText(base64);
    if (!text.trim()) return NextResponse.json({ error: "没有从截图里识别到文字" }, { status: 422 });
    return NextResponse.json({ text: text.slice(0, 3000) });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "截图识别失败" },
      { status: 500 }
    );
  }
}
