-- Table that stores every summary.
create table if not exists public.summaries (
  id         uuid primary key default gen_random_uuid(),
  url        text not null check (char_length(url) <= 2048),
  summary    text not null,
  created_at timestamptz not null default now()
);

create index if not exists summaries_created_at_idx
  on public.summaries (created_at desc);

-- Row Level Security ON. With no policies, anon and authenticated users
-- are denied everything. Only the service_role key (used server-side
-- in our API route) bypasses RLS.
alter table public.summaries enable row level security;

-- Belt and braces: also remove the default table grants Supabase gives
-- to the public-facing roles, so even a future mistaken policy is not enough.
revoke all on public.summaries from anon, authenticated;

-- Verify (run manually, expect rowsecurity = true and no policies):
--   select relrowsecurity from pg_class where oid = 'public.summaries'::regclass;
--   select * from pg_policies where tablename = 'summaries';
