import { NextResponse } from "next/server";
import { getAdminCookieName } from "@/lib/admin-session";

export async function POST() {
  const response = NextResponse.redirect(new URL("/admin/insights", process.env.NEXT_PUBLIC_SITE_URL || "https://auto-photo.vercel.app"));
  response.cookies.set(getAdminCookieName(), "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/admin", maxAge: 0 });
  return response;
}
