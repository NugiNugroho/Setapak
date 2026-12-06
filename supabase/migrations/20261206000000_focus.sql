-- Sesi Fokus: catatan setiap sesi (untuk insight jam produktif per kronotipe).
-- Aman dijalankan ulang.
create table if not exists public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz not null default now(),
  focus_min int not null check (focus_min >= 0),
  cycles int not null default 0,
  plan jsonb not null default '{}',
  task_id uuid references public.tasks on delete set null,
  track_id uuid references public.tracks on delete set null,
  ambience text,
  created_at timestamptz not null default now()
);
create index if not exists focus_sessions_user_started on public.focus_sessions (user_id, started_at desc);
alter table public.focus_sessions enable row level security;
drop policy if exists focus_sessions_own on public.focus_sessions;
create policy focus_sessions_own on public.focus_sessions for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
