"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { getAnalyticsConsent, setAnalyticsConsent, trackEvent } from "@/lib/analytics-client";

export default function AnalyticsConsent() {
  const [visible, setVisible] = useState(false);
  const pathname = usePathname();
  useEffect(() => setVisible(getAnalyticsConsent() === null), []);
  if (!visible) return null;
  return (
    <aside className="analytics-consent" aria-label="匿名使用统计设置">
      <p>是否允许我们收集匿名的页面访问、制作流程和错误统计，帮助改进工具？不会收集照片、截图内容、语音文字或 IP。</p>
      <div>
        <button type="button" onClick={() => { setAnalyticsConsent("rejected"); setVisible(false); }}>暂不</button>
        <button type="button" onClick={() => { setAnalyticsConsent("accepted"); setVisible(false); if (!pathname.startsWith("/admin")) void trackEvent("page_view", { path: pathname }); }}>允许匿名统计</button>
      </div>
    </aside>
  );
}
