-- Existing Supabase projects: run once in SQL Editor.
alter table public.tasks add column if not exists visitor_id uuid;
alter table public.feedback add column if not exists visitor_id uuid;

create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  visitor_id uuid not null,
  event_name text not null check (event_name in (
    'page_view','spec_parse_success','spec_parse_failure','ocr_success','ocr_failure',
    'photo_generate_start','photo_generate_success','photo_generate_failure','photo_download','feedback_submit'
  )),
  properties jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists tasks_visitor_id_idx on public.tasks(visitor_id, created_at desc);
create index if not exists analytics_events_created_at_idx on public.analytics_events(created_at desc);
create index if not exists analytics_events_visitor_id_idx on public.analytics_events(visitor_id, created_at desc);
create index if not exists feedback_created_at_idx on public.feedback(created_at desc);

alter table public.tasks enable row level security;
alter table public.feedback enable row level security;
alter table public.analytics_events enable row level security;
-- Intentionally no public policies. Reads/writes are server-side only.
