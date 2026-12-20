-- ════════════════════════════════════════════════════════════════════
-- Forgely — projects are shared to Explore by default.
-- New projects start public and listed (set by the app). So that empty,
-- never-built projects don't flood the gallery, explore_feed() now only
-- returns projects with at least one snapshot.
-- Run after 0005_explore_details.sql. Safe to run more than once.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.explore_feed(
  p_sort   text default 'trending',
  p_days   int  default 30,
  p_limit  int  default 60,
  p_offset int  default 0
)
returns table (
  id            uuid,
  title         text,
  description   text,
  model         text,
  owner_name    text,
  owner_avatar  text,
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
    -- The owner's description, else the brief the project started from.
    coalesce(
      nullif(btrim(p.description), ''),
      (
        select left(regexp_replace(m.content, '\s+', ' ', 'g'), 400)
        from public.messages m
        where m.project_id = p.id and m.role = 'user'
        order by m.created_at
        limit 1
      )
    ) as description,
    coalesce(
      p.model,
      (
        select m.model from public.messages m
        where m.project_id = p.id and m.role = 'assistant' and m.model is not null
        order by m.created_at desc
        limit 1
      )
    ) as model,
    -- Never reveal an email address: a display name that is just the
    -- email's local part (the sign-up default) is treated as unset.
    case
      when pr.display_name is null or btrim(pr.display_name) = '' then null
      when lower(pr.display_name) = lower(split_part(u.email, '@', 1)) then null
      when pr.display_name like '%@%' then null
      else left(pr.display_name, 60)
    end as owner_name,
    pr.avatar_url as owner_avatar,
    p.thumbnail_url,
    p.share_slug,
    p.updated_at,
    p.created_at,
    coalesce(l.total, 0)  as like_count,
    coalesce(l.recent, 0) as recent_likes,
    exists (
      select 1 from public.project_likes lm
      where lm.project_id = p.id and lm.user_id = auth.uid()
    ) as liked_by_me,
    (p.owner_id = auth.uid()) is true as is_mine
  from public.projects p
  left join public.profiles pr on pr.id = p.owner_id
  left join auth.users u on u.id = p.owner_id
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
    -- Only projects that have been built at least once (every AI turn
    -- saves a snapshot), so new, empty projects stay out of the gallery.
    and exists (select 1 from public.snapshots s where s.project_id = p.id)
  order by
    case when p_sort = 'trending' then coalesce(l.recent, 0) end desc nulls last,
    case when p_sort in ('trending', 'top') then coalesce(l.total, 0) end desc nulls last,
    p.updated_at desc
  limit greatest(1, least(coalesce(p_limit, 60), 100))
  offset greatest(0, coalesce(p_offset, 0));
$$;

revoke all on function public.explore_feed(text, int, int, int) from public;
grant execute on function public.explore_feed(text, int, int, int) to anon, authenticated;
