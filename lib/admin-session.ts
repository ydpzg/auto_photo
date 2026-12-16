import { createHmac, timingSafeEqual } from "node:crypto";

const COOKIE_NAME = "auto_photo_admin";
const SESSION_SECONDS = 60 * 60 * 12;

function signature(expiresAt: string) {
  const secret = process.env.ADMIN_DASHBOARD_PASSWORD;
  if (!secret) throw new Error("ADMIN_DASHBOARD_PASSWORD is not configured");
  return createHmac("sha256", secret).update(expiresAt).digest("base64url");
}

export function createAdminSession() {
  const expiresAt = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS);
  return { token: `${expiresAt}.${signature(expiresAt)}`, maxAge: SESSION_SECONDS, cookieName: COOKIE_NAME };
}

export function isAdminSessionValid(token?: string) {
  if (!token || !process.env.ADMIN_DASHBOARD_PASSWORD) return false;
  const [expiresAt, supplied] = token.split(".");
  if (!expiresAt || !supplied || Number(expiresAt) < Math.floor(Date.now() / 1000)) return false;
  const expected = signature(expiresAt);
  const left = Buffer.from(supplied);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function getAdminCookieName() { return COOKIE_NAME; }

export function passwordMatches(supplied: string) {
  const expected = process.env.ADMIN_DASHBOARD_PASSWORD;
  if (!expected) return false;
  const left = Buffer.from(supplied);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}
