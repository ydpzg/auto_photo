"use client";

import { FormEvent, useState } from "react";

export default function AdminLogin() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: form.get("password") }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "登录失败");
      window.location.reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "登录失败"); setBusy(false);
    }
  }
  return <form className="admin-login" onSubmit={submit}><h1>数据面板</h1><p>管理员登录</p><label htmlFor="admin-password">管理员密码</label><input id="admin-password" name="password" type="password" autoComplete="current-password" required /><button className="button primary" disabled={busy}>{busy ? "验证中…" : "登录"}</button>{error && <p role="alert">{error}</p>}</form>;
}
