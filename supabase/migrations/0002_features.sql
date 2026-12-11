-- ════════════════════════════════════════════════════════════════════
-- Forgely — feature pack 2
--   • Plan mode: messages remember which mode produced them
--   • Project knowledge: per-project instructions sent with every request
--   • Explore: owners can opt public projects into the gallery
--   • Deploy: Netlify site + last deploy URL per project
-- Safe to run once on top of 0001_init.sql.
-- ════════════════════════════════════════════════════════════════════

alter table public.messages
  add column if not exists kind text not null default 'build';

alter table public.messages drop constraint if exists messages_kind_check;
alter table public.messages
  add constraint messages_kind_check check (kind in ('build', 'fix', 'plan'));

alter table public.projects
  add column if not exists instructions     text not null default '',
  add column if not exists listed           boolean not null default false,
  add column if not exists netlify_site_id  text,
  add column if not exists deploy_url       text,
  add column if not exists deployed_at      timestamptz;

-- Explore gallery: newest listed public projects first.
create index if not exists projects_listed_idx
  on public.projects (updated_at desc)
  where visibility = 'public' and listed;
