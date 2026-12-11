-- ════════════════════════════════════════════════════════════════════
-- Forgely — feature pack 3: likes on Explore + trending
--   • project_likes: one row per (project, user)
--   • explore_feed(): the gallery with like counts, sortable by
--     trending (likes in the last N days), top (all-time) or newest
--   • project_like_status(): counts + "liked by me" for the share page
-- Safe to run once on top of 0002_features.sql.
-- ════════════════════════════════════════════════════════════════════

create table if not exists public.project_likes (
  project_id  uuid not null references public.projects (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (project_id, user_id)
);

create index if not exists project_likes_project_recent_idx on public.project_likes (project_id, created_at desc);
create index if not exists project_likes_user_idx on public.project_likes (user_id, created_at desc);

alter table public.project_likes enable row level security;

-- Users see only their own likes; counts come from the functions below,
-- so nobody can list who liked what.
drop policy if exists "likes: read own" on public.project_likes;
create policy "likes: read own" on public.project_likes
  for select using (auth.uid() = user_id);

-- You can like a project only if it is public, listed in Explore, and not yours.
drop policy if exists "likes: like listed projects of others" on public.project_likes;
create policy "likes: like listed projects of others" on public.project_likes
  for insert with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id
        and p.visibility = 'public'
        and p.listed
        and p.owner_id <> auth.uid()
    )
  );

drop policy if exists "likes: unlike own" on public.project_likes;
create policy "likes: unlike own" on public.project_likes
  for delete using (auth.uid() = user_id);

-- ─── Explore feed ───────────────────────────────────────────────────
-- p_sort: 'trending' (likes in the last p_days, then all-time), 'top' (all-time), 'new'.
create or replace function public.explore_feed(
  p_sort   text default 'trending',
  p_days   int  default 30,
  p_limit  int  default 60,
  p_offset int  default 0
)
returns table (
  id            uuid,
  title         text,
  thumbnail_url text,
  share_slug    text,
  updated_at    timestamptz,
  created_at    timestamptz,
  like_count    bigint,
  recent_likes  bigint,
  liked_by_me   boolean,
  is_mine       boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id,
    p.title,
    p.thumbnail_url,
    p.share_slug,
    p.updated_at,
    p.created_at,
    coalesce(l.total, 0)  as like_count,
    coalesce(l.recent, 0) as recent_likes,
    exists (
      select 1 from public.project_likes m
      where m.project_id = p.id and m.user_id = auth.uid()
    ) as liked_by_me,
    (p.owner_id = auth.uid()) is true as is_mine
  from public.projects p
  left join lateral (
    select
      count(*) as total,
      count(*) filter (
        where pl.created_at >= now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365)))
      ) as recent
    from public.project_likes pl
    where pl.project_id = p.id
  ) l on true
  where p.visibility = 'public'
    and p.listed
    and p.share_slug is not null
  order by
    case when p_sort = 'trending' then coalesce(l.recent, 0) end desc nulls last,
    case when p_sort in ('trending', 'top') then coalesce(l.total, 0) end desc nulls last,
    p.updated_at desc
  limit greatest(1, least(coalesce(p_limit, 60), 100))
  offset greatest(0, coalesce(p_offset, 0));
$$;

-- ─── Like status for one shared project ─────────────────────────────
create or replace function public.project_like_status(p_project_id uuid)
returns table (
  like_count  bigint,
  liked_by_me boolean,
  listed      boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*) from public.project_likes pl where pl.project_id = p.id),
    exists (
      select 1 from public.project_likes m
      where m.project_id = p.id and m.user_id = auth.uid()
    ),
    p.listed
  from public.projects p
  where p.id = p_project_id
    and p.visibility = 'public';
$$;

revoke all on function public.explore_feed(text, int, int, int) from public;
revoke all on function public.project_like_status(uuid) from public;
grant execute on function public.explore_feed(text, int, int, int) to anon, authenticated;
grant execute on function public.project_like_status(uuid) to anon, authenticated;
