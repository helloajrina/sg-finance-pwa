-- Run this in your Supabase project SQL Editor
-- Free tier supports thousands of daily updates with instant mobile + web sync.

create table if not exists public.sg_finance_state (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security (RLS)
alter table public.sg_finance_state enable row level security;

-- Simple policy for personal single-user prototype using your Profile Sync ID.
-- For production multi-user security, restrict with auth.uid() = id after enabling Supabase Auth.
create policy "Allow anon read/write by id"
  on public.sg_finance_state
  for all
  using (true)
  with check (true);
