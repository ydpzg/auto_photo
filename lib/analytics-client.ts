"use client";

export type AnalyticsEvent =
  | "page_view"
  | "spec_parse_success"
  | "spec_parse_failure"
  | "ocr_success"
  | "ocr_failure"
  | "photo_generate_start"
  | "photo_generate_success"
  | "photo_generate_failure"
  | "photo_download"
  | "feedback_submit";

export type EventProperties = Record<string, string | number | boolean | null>;

// Bump this when the kinds or purpose of analytics data change so returning visitors are asked again.
const CONSENT_KEY = "auto-photo-analytics-consent-v3";
const OVERSEAS_CONSENT_KEY = "auto-photo-overseas-consent-v3";
const VISITOR_KEY = "auto-photo-visitor-id";
const STORAGE_MAX_AGE = 60 * 60 * 24 * 365;

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${encodeURIComponent(name)}=`;
  try {
    const entry = document.cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(prefix));
    return entry ? decodeURIComponent(entry.slice(prefix.length)) : null;
  } catch { return null; }
}

function writeCookie(name: string, value: string) {
  if (typeof document === "undefined") return;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  try { document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; Path=/; Max-Age=${STORAGE_MAX_AGE}; SameSite=Lax${secure}`; } catch { /* best-effort fallback */ }
}

function deleteCookie(name: string) {
  if (typeof document === "undefined") return;
  try { document.cookie = `${encodeURIComponent(name)}=; Path=/; Max-Age=0; SameSite=Lax`; } catch { /* best-effort cleanup */ }
}

export function getAnalyticsConsent(): "accepted" | "rejected" | null {
  if (typeof window === "undefined") return null;
  let value: string | null = null;
  try { value = window.localStorage.getItem(CONSENT_KEY); } catch { /* use the first-party cookie fallback */ }
  value ??= readCookie(CONSENT_KEY);
  return value === "accepted" || value === "rejected" ? value : null;
}

export function getOverseasConsent(): boolean {
  if (typeof window === "undefined") return false;
  let value: string | null = null;
  try { value = window.localStorage.getItem(OVERSEAS_CONSENT_KEY); } catch { /* use the first-party cookie fallback */ }
  value ??= readCookie(OVERSEAS_CONSENT_KEY);
  return value === "accepted";
}

export function saveOverseasConsent(accepted: boolean) {
  if (typeof window === "undefined") return;
  const value = accepted ? "accepted" : "rejected";
  try { window.localStorage.setItem(OVERSEAS_CONSENT_KEY, value); } catch { /* use the first-party cookie fallback */ }
  writeCookie(OVERSEAS_CONSENT_KEY, value);
}

export function setAnalyticsConsent(value: "accepted" | "rejected") {
  let visitorId: string | null = null;
  try {
    visitorId = window.localStorage.getItem(VISITOR_KEY);
    window.localStorage.setItem(CONSENT_KEY, value);
  } catch { /* the cookie remains the durable consent store */ }
  visitorId ??= readCookie(VISITOR_KEY);
  writeCookie(CONSENT_KEY, value);
  if (value === "rejected") {
    saveOverseasConsent(false);
    try { window.localStorage.removeItem(VISITOR_KEY); } catch { /* remove the cookie copy below */ }
    deleteCookie(VISITOR_KEY);
    if (visitorId) {
      void fetch("/api/analytics/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: JSON.stringify({ visitorId })
      }).catch(() => {});
    }
  }
}

export function getVisitorId(): string | null {
  if (typeof window === "undefined" || getAnalyticsConsent() !== "accepted") return null;
  let id: string | null = null;
  try { id = window.localStorage.getItem(VISITOR_KEY); } catch { /* use the first-party cookie fallback */ }
  id ??= readCookie(VISITOR_KEY);
  if (!id) {
    id = crypto.randomUUID();
    try { window.localStorage.setItem(VISITOR_KEY, id); } catch { /* persist in the first-party cookie */ }
    writeCookie(VISITOR_KEY, id);
  }
  return id;
}

export async function trackEvent(name: AnalyticsEvent, properties: EventProperties = {}) {
  const visitorId = getVisitorId();
  if (!visitorId) return;
  try {
    await fetch("/api/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({ visitorId, name, properties })
    });
  } catch {
    // Analytics must never interrupt photo creation or download.
  }
}
