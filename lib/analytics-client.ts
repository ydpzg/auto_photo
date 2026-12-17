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
const CONSENT_KEY = "auto-photo-analytics-consent-v2";
const VISITOR_KEY = "auto-photo-visitor-id";

export function getAnalyticsConsent(): "accepted" | "rejected" | null {
  if (typeof window === "undefined") return null;
  const value = window.localStorage.getItem(CONSENT_KEY);
  return value === "accepted" || value === "rejected" ? value : null;
}

export function setAnalyticsConsent(value: "accepted" | "rejected") {
  const visitorId = window.localStorage.getItem(VISITOR_KEY);
  window.localStorage.setItem(CONSENT_KEY, value);
  if (value === "rejected") {
    window.localStorage.removeItem(VISITOR_KEY);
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
  let id = window.localStorage.getItem(VISITOR_KEY);
  if (!id) {
    id = crypto.randomUUID();
    window.localStorage.setItem(VISITOR_KEY, id);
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
