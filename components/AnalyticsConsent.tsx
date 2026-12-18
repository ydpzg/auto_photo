"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { getAnalyticsConsent, getOverseasConsent, saveOverseasConsent, setAnalyticsConsent, trackEvent } from "@/lib/analytics-client";

export default function AnalyticsConsent() {
  const [visible, setVisible] = useState(false);
  const [consent, setConsent] = useState<"accepted" | "rejected" | null>(null);
  const [overseasConsent, setOverseasConsent] = useState(false);
  const pathname = usePathname();
  useEffect(() => {
    const value = getAnalyticsConsent();
    setConsent(value);
    setOverseasConsent(getOverseasConsent());
    setVisible(value === null);
  }, []);
  if (!visible) return <button className="analytics-settings" type="button" onClick={() => { setOverseasConsent(getOverseasConsent()); setVisible(true); }}>统计设置</button>;
  return (
    <aside className="analytics-consent" aria-label="使用统计与网络信息授权">
      <p>可选统计：同意后我们会记录访问 IP、按 IP 粗略估算的地区、匿名访客标识和功能使用情况，保存 30 天。IP 定位可能不准确。不同意仍可正常使用；照片、截图和语音文字不会用于统计。详见<a href="/policies/privacy" target="_blank" rel="noreferrer">隐私政策</a>。</p>
      <label><input type="checkbox" checked={overseasConsent} onChange={(event) => { setOverseasConsent(event.target.checked); saveOverseasConsent(event.target.checked); }} />我单独同意 Vercel、Supabase 在境外处理这些统计信息</label>
      <div>
        <button type="button" onClick={() => { setAnalyticsConsent("rejected"); setConsent("rejected"); setVisible(false); }}>{consent === "accepted" ? "撤回同意并删除记录" : "仅使用工具，不参与统计"}</button>
        <button type="button" disabled={!overseasConsent} onClick={() => { setAnalyticsConsent("accepted"); setConsent("accepted"); setVisible(false); if (!pathname.startsWith("/admin")) void trackEvent("page_view", { path: pathname }); }}>同意统计并继续</button>
      </div>
    </aside>
  );
}
