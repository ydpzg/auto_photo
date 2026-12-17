import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export interface TaskRecord {
  id: string;
  visitor_id?: string | null;
  input_type: "text" | "voice" | "screenshot" | "manual";
  raw_text: string | null;
  spec_json: Record<string, unknown>;
  status: "created" | "processing" | "ready" | "failed";
  result_meta: Record<string, unknown>;
  created_at: string;
  expires_at: string;
}

export interface OrderRecord {
  id: string;
  task_id: string;
  amount_cents: number;
  status: "pending" | "paid" | "refunded" | "failed";
  provider: "demo" | "wechat";
  provider_order_id: string | null;
  created_at: string;
  paid_at: string | null;
}

export interface AnalyticsEventRecord {
  visitor_id: string;
  event_name: string;
  properties: Record<string, unknown>;
  created_at: string;
}

export interface FeedbackRecord {
  id: string;
  visitor_id: string | null;
  task_id: string | null;
  rating: number;
  issue_type: string;
  detail: string | null;
  created_at: string;
}

const globalStore = globalThis as unknown as {
  __selfieTasks?: Map<string, TaskRecord>;
  __selfieOrders?: Map<string, OrderRecord>;
};

const tasks = (globalStore.__selfieTasks ??= new Map<string, TaskRecord>());
const orders = (globalStore.__selfieOrders ??= new Map<string, OrderRecord>());

let supabase: SupabaseClient | null = null;
function db(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  supabase ??= createClient(url, key, { auth: { persistSession: false } });
  return supabase;
}

export function usingDatabase(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export async function createTask(
  input: Omit<TaskRecord, "created_at" | "expires_at">
): Promise<TaskRecord> {
  const createdAt = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const record: TaskRecord = { ...input, created_at: createdAt, expires_at: expiresAt };
  const client = db();
  if (!client) {
    tasks.set(record.id, record);
    return record;
  }
  const { data, error } = await client.from("tasks").insert(record).select("*").single();
  if (error) throw new Error(error.message);
  return data as TaskRecord;
}

export async function getTask(id: string): Promise<TaskRecord | null> {
  const client = db();
  if (!client) return tasks.get(id) ?? null;
  const { data, error } = await client.from("tasks").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as TaskRecord | null) ?? null;
}

export async function createOrder(taskId: string, provider: OrderRecord["provider"]): Promise<OrderRecord> {
  const record: OrderRecord = {
    id: crypto.randomUUID(),
    task_id: taskId,
    amount_cents: 100,
    status: "pending",
    provider,
    provider_order_id: null,
    created_at: new Date().toISOString(),
    paid_at: null
  };
  const client = db();
  if (!client) {
    orders.set(record.id, record);
    return record;
  }
  const { data, error } = await client.from("orders").insert(record).select("*").single();
  if (error) throw new Error(error.message);
  return data as OrderRecord;
}

export async function getOrder(id: string): Promise<OrderRecord | null> {
  const client = db();
  if (!client) return orders.get(id) ?? null;
  const { data, error } = await client.from("orders").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as OrderRecord | null) ?? null;
}

export async function markOrderPaid(id: string): Promise<OrderRecord | null> {
  const paidAt = new Date().toISOString();
  const client = db();
  if (!client) {
    const current = orders.get(id);
    if (!current) return null;
    const updated = { ...current, status: "paid" as const, paid_at: paidAt };
    orders.set(id, updated);
    return updated;
  }
  const { data, error } = await client
    .from("orders")
    .update({ status: "paid", paid_at: paidAt })
    .eq("id", id)
    .select("*")
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as OrderRecord | null) ?? null;
}

export async function recordAnalyticsEvent(event: AnalyticsEventRecord) {
  const client = db();
  if (!client) return;
  // Keep event history (including IP data) bounded to the reporting window.
  const now = Date.now();
  if (now - analyticsCleanupAt > 6 * 60 * 60 * 1000) {
    analyticsCleanupAt = now;
    const cutoff = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString();
    await client.from("analytics_events").delete().lt("created_at", cutoff);
  }
  const { error } = await client.from("analytics_events").insert(event);
  if (error) throw new Error(error.message);
}

export async function revokeAnalyticsConsent(visitorId: string) {
  const client = db();
  if (!client) return;
  const [events, tasks, feedback] = await Promise.all([
    client.from("analytics_events").delete().eq("visitor_id", visitorId),
    client.from("tasks").update({ visitor_id: null }).eq("visitor_id", visitorId),
    client.from("feedback").update({ visitor_id: null }).eq("visitor_id", visitorId)
  ]);
  const error = events.error || tasks.error || feedback.error;
  if (error) throw new Error(error.message);
}

export async function deleteExpiredAnalyticsEvents() {
  const client = db();
  if (!client) return;
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const { error } = await client.from("analytics_events").delete().lt("created_at", cutoff);
  if (error) throw new Error(error.message);
}

let analyticsCleanupAt = 0;

export async function createFeedback(input: Omit<FeedbackRecord, "id" | "created_at">) {
  const client = db();
  if (!client) throw new Error("反馈存储未配置");
  const { data, error } = await client.from("feedback").insert(input).select("id, created_at").single();
  if (error) throw new Error(error.message);
  return data;
}

export async function getAdminInsights(since: string) {
  const client = db();
  if (!client) throw new Error("Supabase 未配置，后台统计不可用");
  const [eventsResult, feedbackResult, tasksResult] = await Promise.all([
    client.from("analytics_events").select("visitor_id,event_name,properties,created_at").gte("created_at", since).order("created_at", { ascending: false }).limit(12000),
    client.from("feedback").select("id,visitor_id,task_id,rating,issue_type,detail,created_at").gte("created_at", since).order("created_at", { ascending: false }).limit(300),
    client.from("tasks").select("id,visitor_id,input_type,status,result_meta,created_at").gte("created_at", since).order("created_at", { ascending: false }).limit(10000)
  ]);
  const error = eventsResult.error || feedbackResult.error || tasksResult.error;
  if (error) throw new Error(error.message);
  return {
    events: (eventsResult.data ?? []) as AnalyticsEventRecord[],
    feedback: (feedbackResult.data ?? []) as FeedbackRecord[],
    tasks: (tasksResult.data ?? []) as Array<Pick<TaskRecord, "id" | "visitor_id" | "input_type" | "status" | "result_meta" | "created_at">>
  };
}
