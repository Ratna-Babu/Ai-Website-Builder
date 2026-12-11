-- ════════════════════════════════════════════════════════════════════
-- AI Website Builder 2.0 — initial schema
-- Every table has Row Level Security. Ownership is enforced in Postgres,
-- not only in application code.
-- ════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- ─── profiles ───────────────────────────────────────────────────────
create table public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  display_name   text,
  avatar_url     text,
  default_model  text,             -- "<provider>:<modelId>"
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles: read own"   on public.profiles for select using (auth.uid() = id);
create policy "profiles: update own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- Create a profile row automatically on sign-up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─── api_keys (BYOK, encrypted at the application layer) ─────────────
create table public.api_keys (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  provider       text not null,
  label          text,
  base_url       text,             -- for OpenAI-compatible endpoints
  model_ids      text[],           -- optional custom models for this key
  encrypted_key  text not null,    -- AES-256-GCM: iv.tag.ciphertext (base64)
  key_hint       text not null,    -- last 4 characters, for display
  created_at     timestamptz not null default now(),
  unique (user_id, provider)
);

alter table public.api_keys enable row level security;
-- Intentionally NO policies for the anon/authenticated roles: the browser can
-- never read, write, or even list encrypted keys. Server routes use the
-- service role after verifying the session.

-- Safe view for listing a user's keys without the ciphertext.
create view public.api_keys_public
with (security_invoker = false) as
  select id, user_id, provider, label, base_url, model_ids, key_hint, created_at
  from public.api_keys
  where user_id = auth.uid();

grant select on public.api_keys_public to authenticated;

-- ─── projects ───────────────────────────────────────────────────────
create table public.projects (
  id                   uuid primary key default gen_random_uuid(),
  owner_id             uuid not null references auth.users (id) on delete cascade,
  title                text not null default 'Untitled project',
  description          text,
  files                jsonb not null default '{}'::jsonb,   -- { "src/App.tsx": "..." }
  model                text,                                  -- last used "<provider>:<modelId>"
  current_snapshot_id  uuid,
  visibility           text not null default 'private' check (visibility in ('private', 'public')),
  share_slug           text unique,
  forked_from          uuid references public.projects (id) on delete set null,
  thumbnail_url        text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create index projects_owner_updated_idx on public.projects (owner_id, updated_at desc);

alter table public.projects enable row level security;

create policy "projects: owner all" on public.projects
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

create policy "projects: public read" on public.projects
  for select using (visibility = 'public');

-- ─── messages ───────────────────────────────────────────────────────
create table public.messages (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects (id) on delete cascade,
  role         text not null check (role in ('user', 'assistant')),
  content      text not null default '',
  attachments  jsonb not null default '[]'::jsonb,   -- [{ path, mediaType, name }]
  model        text,
  usage        jsonb,
  status       text not null default 'complete' check (status in ('complete', 'error', 'aborted')),
  created_at   timestamptz not null default now()
);

create index messages_project_created_idx on public.messages (project_id, created_at);

alter table public.messages enable row level security;

create policy "messages: owner all" on public.messages
  for all using (
    exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
  ) with check (
    exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
  );

create policy "messages: public read" on public.messages
  for select using (
    exists (select 1 from public.projects p where p.id = project_id and p.visibility = 'public')
  );

-- ─── snapshots (version history) ────────────────────────────────────
create table public.snapshots (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects (id) on delete cascade,
  message_id   uuid references public.messages (id) on delete set null,
  label        text not null,
  files        jsonb not null,
  created_at   timestamptz not null default now()
);

create index snapshots_project_created_idx on public.snapshots (project_id, created_at desc);

alter table public.snapshots enable row level security;

create policy "snapshots: owner all" on public.snapshots
  for all using (
    exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
  ) with check (
    exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid())
  );

alter table public.projects
  add constraint projects_current_snapshot_fk
  foreign key (current_snapshot_id) references public.snapshots (id) on delete set null;

-- ─── updated_at triggers ────────────────────────────────────────────
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger projects_touch before update on public.projects
  for each row execute function public.touch_updated_at();
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ─── storage ────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public)
values ('attachments', 'attachments', false), ('thumbnails', 'thumbnails', true)
on conflict (id) do nothing;

-- Files live under "<user_id>/..." in both buckets.
create policy "attachments: owner read" on storage.objects for select
  using (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "attachments: owner write" on storage.objects for insert
  with check (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "attachments: owner delete" on storage.objects for delete
  using (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "thumbnails: public read" on storage.objects for select
  using (bucket_id = 'thumbnails');
create policy "thumbnails: owner write" on storage.objects for insert
  with check (bucket_id = 'thumbnails' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "thumbnails: owner update" on storage.objects for update
  using (bucket_id = 'thumbnails' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "thumbnails: owner delete" on storage.objects for delete
  using (bucket_id = 'thumbnails' and (storage.foldername(name))[1] = auth.uid()::text);
