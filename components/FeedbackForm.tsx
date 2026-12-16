"use client";

import { FormEvent, useState } from "react";
import { getVisitorId, trackEvent } from "@/lib/analytics-client";

const ISSUES = [
  ["success", "使用顺利"],
  ["spec", "规格识别不准"],
  ["crop", "裁剪不方便"],
  ["background", "换底效果不好"],
  ["file_size", "文件大小不符合"],
  ["download", "下载遇到问题"],
  ["other", "其他问题"]
] as const;

export default function FeedbackForm({ taskId }: { taskId: string | null }) {
  const [rating, setRating] = useState(5);
  const [issueType, setIssueType] = useState<(typeof ISSUES)[number][0]>("success");
  const [detail, setDetail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("sending");
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitorId: getVisitorId(), taskId, rating, issueType, detail: detail.trim() || null })
      });
      if (!response.ok) throw new Error("submit failed");
      void trackEvent("feedback_submit", { issue: issueType });
      setState("sent");
    } catch {
      setState("error");
    }
  }

  return (
    <details className="feedback-box">
      <summary>遇到问题或有建议？提交反馈</summary>
      {state === "sent" ? <p className="feedback-success">收到啦，谢谢你帮我们改进。</p> : (
        <form onSubmit={submit}>
          <label>整体体验
            <select value={rating} onChange={(event) => setRating(Number(event.target.value))}>
              <option value={5}>5 · 很满意</option><option value={4}>4 · 满意</option><option value={3}>3 · 一般</option><option value={2}>2 · 不太好</option><option value={1}>1 · 很不满意</option>
            </select>
          </label>
          <label>反馈类型
            <select value={issueType} onChange={(event) => setIssueType(event.target.value as typeof issueType)}>
              {ISSUES.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </label>
          <label>补充说明（选填）
            <textarea value={detail} onChange={(event) => setDetail(event.target.value)} maxLength={1000} rows={3} placeholder="描述遇到的情况即可，请不要填写身份证号等敏感信息。" />
          </label>
          <button className="button secondary" type="submit" disabled={state === "sending"}>{state === "sending" ? "提交中…" : "提交反馈"}</button>
          {state === "error" && <p className="studio-error" role="alert">反馈没提交成功，请稍后重试。</p>}
        </form>
      )}
    </details>
  );
}
