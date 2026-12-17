"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { getAnalyticsConsent, setAnalyticsConsent, trackEvent } from "@/lib/analytics-client";

export default function AnalyticsConsent() {
  const [visible, setVisible] = useState(false);
  const [consent, setConsent] = useState<"accepted" | "rejected" | null>(null);
  const [infoConsent, setInfoConsent] = useState(false);
  const [overseasConsent, setOverseasConsent] = useState(false);
  const pathname = usePathname();
  useEffect(() => {
    const value = getAnalyticsConsent();
    setConsent(value);
    setVisible(value === null);
  }, []);
  if (!visible) return <button className="analytics-settings" type="button" onClick={() => { setInfoConsent(false); setOverseasConsent(false); setVisible(true); }}>统计设置</button>;
  return (
    <aside className="analytics-consent" aria-label="使用统计与网络信息授权">
      <p>可选统计：记录访问 IP、根据 IP 粗略估算的国家/地区/城市、匿名访客标识和功能使用情况，用于产品统计，保存 30 天。IP 定位可能不准确；拒绝后仍可正常使用，照片、截图内容和语音文字不会用于统计。请阅读<a href="/policies/privacy" target="_blank" rel="noreferrer">隐私政策</a>。</p>
      <label><input type="checkbox" checked={infoConsent} onChange={(event) => setInfoConsent(event.target.checked)} />我同意收集 IP 和估算地区用于使用统计</label>
      <label><input type="checkbox" checked={overseasConsent} onChange={(event) => setOverseasConsent(event.target.checked)} />我知晓并同意 Vercel、Supabase 可能在境外处理这些信息</label>
      <div>
        <button type="button" onClick={() => { setAnalyticsConsent("rejected"); setConsent("rejected"); setVisible(false); }}>{consent === "accepted" ? "撤回同意并删除记录" : "暂不"}</button>
        <button type="button" disabled={!infoConsent || !overseasConsent} onClick={() => { setAnalyticsConsent("accepted"); setConsent("accepted"); setVisible(false); if (!pathname.startsWith("/admin")) void trackEvent("page_view", { path: pathname }); }}>同意以上并开始统计</button>
      </div>
    </aside>
  );
}
