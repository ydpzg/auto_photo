import { cookies } from "next/headers";
import AdminLogin from "@/components/AdminLogin";
import { getAdminCookieName, isAdminSessionValid } from "@/lib/admin-session";
import { getAdminInsights } from "@/lib/store";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "管理数据面板", robots: { index: false, follow: false } };

function countEvents(events: Array<{ event_name: string }>, name: string) {
  return events.filter((event) => event.event_name === name).length;
}

const chinaRegions: Record<string, string> = {
  BJ: "北京", SH: "上海", TJ: "天津", CQ: "重庆", HE: "河北", SX: "山西", NM: "内蒙古",
  LN: "辽宁", JL: "吉林", HL: "黑龙江", JS: "江苏", ZJ: "浙江", AH: "安徽", FJ: "福建",
  JX: "江西", SD: "山东", HA: "河南", HB: "湖北", HN: "湖南", GD: "广东", GX: "广西",
  HI: "海南", SC: "四川", GZ: "贵州", YN: "云南", XZ: "西藏", SN: "陕西", GS: "甘肃",
  QH: "青海", NX: "宁夏", XJ: "新疆", HK: "香港", MO: "澳门", TW: "台湾"
};

function eventProperty(event: { properties: Record<string, unknown> }, key: string) {
  const value = event.properties[key];
  return typeof value === "string" ? value : null;
}

function areaLabel(event: { properties: Record<string, unknown> }) {
  const country = eventProperty(event, "country_code");
  const rawRegion = eventProperty(event, "region_code");
  const city = eventProperty(event, "city");
  if (!country && !rawRegion && !city) {
    return eventProperty(event, "network_info_version") ? "平台未返回地区" : "功能上线前未采集";
  }
  const regionCode = rawRegion?.replace(/^CN-/, "").toUpperCase() ?? "";
  const region = country === "CN" ? chinaRegions[regionCode] ?? rawRegion : rawRegion;
  return [country === "CN" ? "中国" : country, region, city]
    .filter(Boolean)
    .join(" · ") || "未知地区";
}

export default async function InsightsPage() {
  if (!process.env.ADMIN_DASHBOARD_PASSWORD) return <main className="admin-page"><p>请先在 Vercel 配置 ADMIN_DASHBOARD_PASSWORD，再重新部署。</p></main>;
  const cookieStore = await cookies();
  const token = cookieStore.get(getAdminCookieName())?.value;
  if (!isAdminSessionValid(token)) return <main className="admin-page"><AdminLogin /></main>;

  let data;
  let error = "";
  try {
    data = await getAdminInsights(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());
  } catch (caught) {
    error = caught instanceof Error ? caught.message : "读取统计失败";
  }
  const events = data?.events ?? [];
  const tasks = data?.tasks ?? [];
  const feedback = data?.feedback ?? [];
  const visitors = new Set(events.map((event) => event.visitor_id));
  const latestPageViews = new Map<string, (typeof events)[number]>();
  for (const event of events) {
    if (event.event_name === "page_view" && !latestPageViews.has(event.visitor_id)) {
      latestPageViews.set(event.visitor_id, event);
    }
  }
  const areaCounts = new Map<string, number>();
  for (const event of latestPageViews.values()) {
    if (!eventProperty(event, "network_info_version")) continue;
    const area = areaLabel(event);
    areaCounts.set(area, (areaCounts.get(area) ?? 0) + 1);
  }
  const topAreas = [...areaCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20);
  const usageCounts = new Map<string, number>();
  for (const task of tasks) if (task.visitor_id) usageCounts.set(task.visitor_id, (usageCounts.get(task.visitor_id) ?? 0) + 1);
  const topVisitors = [...usageCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30);

  return <main className="admin-page">
    <header className="admin-head"><div><p className="section-kicker">一寸通 / 近 30 天</p><h1>使用数据与用户反馈</h1></div><form action="/api/admin/logout" method="post"><button className="button secondary">退出登录</button></form></header>
    {error && <p className="studio-error">{error}。请确认已在 Supabase 执行 analytics_feedback 迁移脚本。</p>}
    <section className="admin-metrics">
      <article><span>匿名访客</span><strong>{visitors.size}</strong></article>
      <article><span>页面访问</span><strong>{countEvents(events, "page_view")}</strong></article>
      <article><span>制作任务</span><strong>{tasks.length}</strong></article>
      <article><span>下载次数</span><strong>{countEvents(events, "photo_download")}</strong></article>
      <article><span>生成失败</span><strong>{countEvents(events, "photo_generate_failure")}</strong></article>
      <article><span>反馈条数</span><strong>{feedback.length}</strong></article>
    </section>
    <div className="admin-columns">
      <section className="admin-card"><h2>流程漏斗</h2><dl className="admin-list">
        <div><dt>要求识别成功 / 失败</dt><dd>{countEvents(events, "spec_parse_success")} / {countEvents(events, "spec_parse_failure")}</dd></div>
        <div><dt>截图 OCR 成功 / 失败</dt><dd>{countEvents(events, "ocr_success")} / {countEvents(events, "ocr_failure")}</dd></div>
        <div><dt>开始生成</dt><dd>{countEvents(events, "photo_generate_start")}</dd></div>
        <div><dt>生成成功</dt><dd>{countEvents(events, "photo_generate_success")}</dd></div>
      </dl></section>
      <section className="admin-card"><h2>各匿名访客制作次数</h2>{topVisitors.length ? <div className="admin-scroll"><table><thead><tr><th>匿名 ID</th><th>任务数</th></tr></thead><tbody>{topVisitors.map(([id, count]) => <tr key={id}><td><code>{id.slice(0, 8)}…</code></td><td>{count}</td></tr>)}</tbody></table></div> : <p>暂时没有同意匿名统计的访客任务。</p>}</section>
    </div>
    <div className="admin-columns">
      <section className="admin-card"><h2>访客地区（近 30 天）</h2>{topAreas.length ? <div className="admin-scroll"><table><thead><tr><th>IP 估算地区</th><th>访客数</th></tr></thead><tbody>{topAreas.map(([area, count]) => <tr key={area}><td>{area}</td><td>{count}</td></tr>)}</tbody></table></div> : <p>暂无地区统计。</p>}</section>
      <section className="admin-card"><h2>最近访问 IP</h2>{latestPageViews.size ? <div className="admin-scroll"><table><thead><tr><th>时间</th><th>IP 地址</th><th>IP 估算地区</th></tr></thead><tbody>{[...latestPageViews.values()].slice(0, 100).map((event) => {
        const hasNetworkInfo = Boolean(eventProperty(event, "network_info_version"));
        return <tr key={`${event.visitor_id}-${event.created_at}`}><td>{new Date(event.created_at).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })}</td><td><code>{eventProperty(event, "ip_address") || (hasNetworkInfo ? "平台未返回 IP" : "功能上线前未采集")}</code></td><td>{areaLabel(event)}</td></tr>;
      })}</tbody></table></div> : <p>暂无 IP 统计。</p>}</section>
    </div>
    <section className="admin-card"><h2>最近反馈</h2>{feedback.length ? <div className="admin-scroll"><table><thead><tr><th>时间</th><th>评分</th><th>类型</th><th>说明</th><th>访客</th></tr></thead><tbody>{feedback.map((item) => <tr key={item.id}><td>{new Date(item.created_at).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })}</td><td>{item.rating}/5</td><td>{item.issue_type}</td><td>{item.detail || "—"}</td><td><code>{item.visitor_id?.slice(0, 8) ?? "未授权统计"}</code></td></tr>)}</tbody></table></div> : <p>还没有收到反馈。</p>}</section>
    <p className="admin-note">仅展示已同意统计的访客。地区根据 IP 粗略估算，可能不准确。IP 与事件数据最长保留 30 天；匿名 ID 是浏览器标识，不代表真实身份。</p>
  </main>;
}
