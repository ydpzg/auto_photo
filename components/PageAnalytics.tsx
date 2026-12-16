"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { trackEvent } from "@/lib/analytics-client";

export default function PageAnalytics() {
  const pathname = usePathname();
  useEffect(() => { if (!pathname.startsWith("/admin")) void trackEvent("page_view", { path: pathname }); }, [pathname]);
  return null;
}
