import { NextResponse } from "next/server";
import { z } from "zod";
import { createOrder, getTask } from "@/lib/store";

export const runtime = "nodejs";

const bodySchema = z.object({ taskId: z.string().uuid() });

export async function POST(request: Request) {
  try {
    const { taskId } = bodySchema.parse(await request.json());
    const task = await getTask(taskId);
    if (!task) return NextResponse.json({ error: "任务不存在" }, { status: 404 });
    const provider = process.env.PAYMENT_MODE === "wechat" ? "wechat" : "demo";
    const order = await createOrder(taskId, provider);
    return NextResponse.json({
      order,
      mode: provider,
      message: provider === "demo" ? "当前为测试支付，不会扣款" : "请调用微信支付下单"
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "创建订单失败" },
      { status: 400 }
    );
  }
}
