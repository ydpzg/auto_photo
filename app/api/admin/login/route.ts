import { NextResponse } from "next/server";
import { createAdminSession, getAdminCookieName, passwordMatches } from "@/lib/admin-session";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!process.env.ADMIN_DASHBOARD_PASSWORD) return NextResponse.json({ error: "后台尚未配置管理员密码。" }, { status: 503 });
  try {
    const body = await request.json();
    if (typeof body.password !== "string" || !passwordMatches(body.password)) {
      return NextResponse.json({ error: "密码不正确。" }, { status: 401 });
    }
    const session = createAdminSession();
    const response = NextResponse.json({ ok: true });
    response.cookies.set(session.cookieName, session.token, {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/admin", maxAge: session.maxAge
    });
    return response;
  } catch {
    return NextResponse.json({ error: "登录失败。" }, { status: 400 });
  }
}
