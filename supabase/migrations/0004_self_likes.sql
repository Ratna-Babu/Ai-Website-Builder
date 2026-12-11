-- ════════════════════════════════════════════════════════════════════
-- Forgely — let people like their own projects in Explore.
-- Replaces the insert policy from 0003_likes.sql. Run after 0003.
-- ════════════════════════════════════════════════════════════════════

drop policy if exists "likes: like listed projects of others" on public.project_likes;
drop policy if exists "likes: like listed projects" on public.project_likes;

-- You can like any public project that is listed in Explore, including your own (once).
create policy "likes: like listed projects" on public.project_likes
  for insert with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id
        and p.visibility = 'public'
        and p.listed
    )
  );
