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
    <section className="admin-card"><h2>最近反馈</h2>{feedback.length ? <div className="admin-scroll"><table><thead><tr><th>时间</th><th>评分</th><th>类型</th><th>说明</th><th>访客</th></tr></thead><tbody>{feedback.map((item) => <tr key={item.id}><td>{new Date(item.created_at).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })}</td><td>{item.rating}/5</td><td>{item.issue_type}</td><td>{item.detail || "—"}</td><td><code>{item.visitor_id?.slice(0, 8) ?? "未授权统计"}</code></td></tr>)}</tbody></table></div> : <p>还没有收到反馈。</p>}</section>
    <p className="admin-note">仅展示已同意匿名统计的访客。匿名 ID 是浏览器标识，不代表真实身份；清理浏览器数据或换设备后会产生新 ID。</p>
  </main>;
}
