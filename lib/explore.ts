"use client";

import { createClient } from "@/lib/supabase/client";
import { friendlyDbError } from "@/lib/errors";

export type FeedSort = "trending" | "top" | "new";

export type FeedItem = {
  id: string;
  title: string;
  thumbnail_url: string | null;
  share_slug: string;
  updated_at: string;
  like_count: number;
  recent_likes: number;
  liked_by_me: boolean;
  is_mine: boolean;
  /** From 0005_explore_details.sql; missing on older databases. */
  description?: string | null;
  model?: string | null;
  owner_name?: string | null;
  owner_avatar?: string | null;
  created_at?: string;
};

/** Days counted as "trending". */
export const TRENDING_DAYS = 30;

/** PostgREST / Postgres codes for "function not found": 0003_likes.sql hasn't been run. */
function isMissingFunction(error: { code?: string; message?: string }) {
  return error.code === "PGRST202" || error.code === "42883" || /explore_feed|function .* does not exist/i.test(error.message ?? "");
}

/**
 * Listed public projects with like counts. Falls back to a plain listing
 * without likes when the 0003 migration hasn't been applied yet.
 */
export async function fetchFeed(sort: FeedSort, limit = 60): Promise<{ items: FeedItem[]; likes: boolean }> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("explore_feed", { p_sort: sort, p_days: TRENDING_DAYS, p_limit: limit, p_offset: 0 });
  if (!error) {
    return {
      items: ((data ?? []) as FeedItem[]).map((r) => ({ ...r, like_count: Number(r.like_count), recent_likes: Number(r.recent_likes) })),
      likes: true,
    };
  }
  if (!isMissingFunction(error)) throw new Error("The gallery isn't available right now.");

  const fallback = await supabase
    .from("projects")
    .select("id, title, description, model, thumbnail_url, share_slug, updated_at, created_at")
    .eq("visibility", "public")
    .eq("listed", true)
    .not("share_slug", "is", null)
    .order("updated_at", { ascending: false })
    .limit(limit);
  if (fallback.error) throw new Error("The gallery isn't available right now.");
  return {
    items: (fallback.data ?? []).map((r) => ({ ...(r as Pick<FeedItem, "id" | "title" | "description" | "model" | "thumbnail_url" | "share_slug" | "updated_at" | "created_at">), like_count: 0, recent_likes: 0, liked_by_me: false, is_mine: false })),
    likes: false,
  };
}

/** Like or unlike. RLS only allows liking listed public projects. */
export async function setLiked(projectId: string, userId: string, liked: boolean) {
  const supabase = createClient();
  const { error } = liked
    ? await supabase.from("project_likes").insert({ project_id: projectId, user_id: userId })
    : await supabase.from("project_likes").delete().eq("project_id", projectId).eq("user_id", userId);
  // Already liked (double click across tabs) is fine.
  if (error && error.code !== "23505") throw friendlyDbError(error, liked ? "like this project" : "remove your like");
}

export type LikeStatus = { like_count: number; liked_by_me: boolean; listed: boolean };

/** Likes for one public project; null when unavailable (e.g. migration 0003 not run). */
export async function fetchLikeStatus(projectId: string): Promise<LikeStatus | null> {
  const { data, error } = await createClient().rpc("project_like_status", { p_project_id: projectId });
  if (error || !data?.[0]) return null;
  const r = data[0] as LikeStatus;
  return { ...r, like_count: Number(r.like_count) };
}
