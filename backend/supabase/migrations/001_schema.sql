-- 001_schema.sql
-- Email agent: tables, RLS, Realtime
-- Run in Supabase SQL Editor. Also commit to supabase/migrations/001_schema.sql

create extension if not exists pgcrypto;

-- ============ TABLES ============

create table if not exists google_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  email text,
  refresh_token_encrypted text,
  history_id text,
  watch_expiration timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  working_hours jsonb not null default
    '{"start":"09:00","end":"17:00","days":[1,2,3,4,5],"timezone":"UTC"}',
  tone text not null default 'professional',
  autonomy text not null default 'draft_only'
    check (autonomy in ('draft_only','auto_send')),
  confidence_threshold numeric not null default 0.8,
  updated_at timestamptz not null default now()
);

create table if not exists threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  gmail_thread_id text,
  gmail_message_id text,
  subject text,
  sender text,
  snippet text,
  body text,
  category text check (category in ('needs_reply','meeting_request','fyi','ignore')),
  status text not null default 'new'
    check (status in ('new','processing','done','failed')),
  is_simulated boolean not null default false,
  received_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (user_id, gmail_message_id)
);

create table if not exists agent_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  thread_id uuid references threads(id) on delete cascade,
  status text not null default 'queued'
    check (status in ('queued','running','awaiting_approval','completed','failed')),
  summary text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists run_steps (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references agent_runs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  idx integer not null,
  type text not null
    check (type in ('thought','tool_call','tool_result','action','error')),
  tool text,
  input jsonb,
  output jsonb,
  created_at timestamptz not null default now(),
  unique (run_id, idx)
);

create table if not exists actions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  run_id uuid references agent_runs(id) on delete cascade,
  thread_id uuid references threads(id) on delete cascade,
  type text not null default 'reply'
    check (type in ('reply','calendar_event')),
  status text not null default 'draft'
    check (status in ('draft','sent','booked','pending_approval','rejected')),
  to_email text,
  subject text,
  body text,
  confidence numeric,
  metadata jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists followups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  thread_id uuid references threads(id) on delete cascade,
  due_date timestamptz not null,
  note text,
  status text not null default 'pending'
    check (status in ('pending','done','dismissed')),
  created_at timestamptz not null default now()
);

create table if not exists digests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  digest_date date not null,
  summary text,
  stats jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, digest_date)
);

-- ============ INDEXES ============

create index if not exists idx_threads_user on threads(user_id, received_at desc);
create index if not exists idx_runs_user on agent_runs(user_id, created_at desc);
create index if not exists idx_steps_run on run_steps(run_id, idx);
create index if not exists idx_actions_user_status on actions(user_id, status);
create index if not exists idx_followups_due on followups(user_id, due_date);

-- ============ RLS ============
-- Every table: users only see and change their own rows.
-- The backend uses the service_role key, which bypasses RLS.

do $$
declare t text;
begin
  foreach t in array array[
    'settings','threads','agent_runs','run_steps',
    'actions','followups','digests'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "own rows" on %I', t);
    execute format(
      'create policy "own rows" on %I for all
         using (user_id = auth.uid())
         with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- google_accounts holds the encrypted refresh token.
-- RLS on, and NO policy, so the frontend can never read it.
-- Only the backend (service_role) touches this table.
alter table google_accounts enable row level security;

-- ============ REALTIME ============
-- Live dashboard and run trace

alter publication supabase_realtime add table agent_runs;
alter publication supabase_realtime add table run_steps;
alter publication supabase_realtime add table actions;
