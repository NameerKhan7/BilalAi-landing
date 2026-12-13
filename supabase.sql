-- Run once in the Supabase SQL editor.
create table if not exists public.waitlist (
  id bigint generated always as identity primary key,
  email text not null unique,
  role text,
  wants text,
  created_at timestamptz not null default now()
);

-- Lock the table. The API route uses the service key, which bypasses RLS.
-- With no policies, browsers using the public anon key cannot read or write it.
alter table public.waitlist enable row level security;
