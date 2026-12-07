-- PulseGuard Supabase Schema (Postgres + Row Level Security)
-- Privacy invariant (Build Guide Section 21):
-- Never store uploaded videos, video frames, or biometric face embeddings.
-- Only store non-biometric screening metadata for authenticated user history.

create table if not exists public.screening_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  label text not null check (label in ('Likely Manipulated', 'No Strong Manipulation Signal', 'Uncertain')),
  score numeric(5, 4) not null check (score >= 0 and score <= 1),
  confidence text not null check (confidence in ('Low', 'Medium', 'High')),
  visual_score numeric(5, 4) not null,
  quality_weight numeric(5, 4) not null,
  median_bpm numeric(5, 1),
  visual_model_id text not null,
  duration_seconds numeric(6, 2),
  created_at timestamptz not null default now()
);

create index if not exists idx_screening_runs_user_created
  on public.screening_runs (user_id, created_at desc);

alter table public.screening_runs enable row level security;

create policy "Users can view their own screening runs"
  on public.screening_runs
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own screening runs"
  on public.screening_runs
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

revoke all on public.screening_runs from anon;
grant select, insert on public.screening_runs to authenticated;
