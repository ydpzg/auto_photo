import { NextResponse } from "next/server";
import { getOrder, markOrderPaid } from "@/lib/store";

export const runtime = "nodejs";

export async function POST(_: Request, context: { params: Promise<{ id: string }> }) {
  if (process.env.PAYMENT_MODE === "wechat") {
    return NextResponse.json({ error: "生产环境不允许测试支付" }, { status: 403 });
  }
  const { id } = await context.params;
  const order = await getOrder(id);
  if (!order) return NextResponse.json({ error: "订单不存在" }, { status: 404 });
  const paid = await markOrderPaid(id);
  return NextResponse.json({ order: paid });
}
