create extension if not exists pgcrypto;

create table if not exists public.tasks (
  id uuid primary key,
  input_type text not null check (input_type in ('text','voice','screenshot','manual')),
  raw_text text,
  spec_json jsonb not null,
  status text not null default 'created' check (status in ('created','processing','ready','failed')),
  result_meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists public.orders (
  id uuid primary key,
  task_id uuid not null references public.tasks(id) on delete cascade,
  amount_cents integer not null default 100 check (amount_cents = 100),
  status text not null default 'pending' check (status in ('pending','paid','refunded','failed')),
  provider text not null check (provider in ('demo','wechat')),
  provider_order_id text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  task_id uuid references public.tasks(id) on delete set null,
  rating smallint check (rating between 1 and 5),
  issue_type text,
  detail text,
  created_at timestamptz not null default now()
);

create index if not exists tasks_created_at_idx on public.tasks(created_at desc);
create index if not exists orders_task_id_idx on public.orders(task_id);
create index if not exists orders_status_idx on public.orders(status);
alter table public.tasks enable row level security;
alter table public.orders enable row level security;
alter table public.feedback enable row level security;
-- 不创建匿名读取策略；所有访问均经 Next.js 服务端 service role。
