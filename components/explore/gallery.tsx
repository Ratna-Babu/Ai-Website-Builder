"use client";

import { FlameIcon, HeartIcon, Loader2Icon, SearchIcon, SparklesIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { FeedCard } from "@/components/explore/feed-card";
import { fetchFeed, TRENDING_DAYS, type FeedItem, type FeedSort } from "@/lib/explore";
import { cn } from "@/lib/utils";

const TABS: { id: FeedSort; label: string; icon: React.ElementType; hint: string }[] = [
  { id: "trending", label: "Trending", icon: FlameIcon, hint: `Most liked in the last ${TRENDING_DAYS} days` },
  { id: "top", label: "Most liked", icon: HeartIcon, hint: "All-time favourites" },
  { id: "new", label: "Newest", icon: SparklesIcon, hint: "Freshly updated builds" },
];

function sortFromUrl(): FeedSort {
  const s = new URLSearchParams(window.location.search).get("sort");
  return s === "top" || s === "new" ? s : "trending";
}

export function ExploreGallery() {
  const [sort, setSort] = useState<FeedSort | null>(null);
  const [feeds, setFeeds] = useState<Partial<Record<FeedSort, FeedItem[]>>>({});
  const [likes, setLikes] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const load = useCallback((s: FeedSort) => {
    fetchFeed(s)
      .then((r) => {
        setLikes(r.likes);
        setFeeds((f) => ({ ...f, [s]: r.items }));
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  // The URL decides the first tab (?sort=top from the landing page); read it after hydration.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setSort(sortFromUrl()), []);

  useEffect(() => {
    if (sort) load(sort);
  }, [sort, load]);

  function choose(s: FeedSort) {
    setSort(s);
    const url = new URL(window.location.href);
    if (s === "trending") url.searchParams.delete("sort");
    else url.searchParams.set("sort", s);
    window.history.replaceState(null, "", url);
  }

  // Keep every loaded tab in sync after a like, so switching tabs never shows stale hearts.
  const onLikeChange = useCallback((id: string, liked: boolean, count: number) => {
    setFeeds((f) =>
      Object.fromEntries(
        Object.entries(f).map(([k, list]) => [
          k,
          list?.map((p) =>
            p.id === id ? { ...p, liked_by_me: liked, like_count: count, recent_likes: Math.max(0, p.recent_likes + (liked ? 1 : -1)) } : p,
          ),
        ]),
      ),
    );
  }, []);

  const items = sort ? (feeds[sort] ?? null) : null;
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (items ?? []).filter((p) => !q || p.title.toLowerCase().includes(q));
  }, [items, query]);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-14">
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="label-mono">Explore · community builds</div>
          <h1 className="font-display mt-3 text-6xl leading-[0.95] md:text-7xl">
            Steal like an <em className="text-ember">artist</em>.
          </h1>
          <p className="mt-4 max-w-lg text-muted-foreground">
            Apps people built with Forgely and chose to share. Open one to see it running live, read the code, and fork it into your own studio.
            {likes && " Heart the ones you love — the best rise to the top."}
          </p>
        </div>
        <label className="flex w-full items-center gap-2 rounded-full border bg-card px-4 py-2 md:w-72">
          <SearchIcon className="size-4 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search builds…"
            className="w-full bg-transparent text-sm outline-none"
            aria-label="Search builds"
          />
        </label>
      </div>

      {likes && (
        <div className="mt-10 flex flex-wrap items-center gap-3">
          <div className="flex rounded-full border bg-card p-1" role="tablist" aria-label="Sort builds">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={sort === t.id}
                onClick={() => choose(t.id)}
                className={cn(
                  "flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm transition",
                  sort === t.id ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <t.icon className={cn("size-3.5", sort === t.id && t.id === "trending" && "text-ember")} />
                {t.label}
              </button>
            ))}
          </div>
          <span className="label-mono">{TABS.find((t) => t.id === sort)?.hint}</span>
        </div>
      )}

      <div className={likes ? "mt-8" : "mt-12"}>
        {!items && !error && (
          <div className="grid h-60 place-items-center">
            <Loader2Icon className="size-5 animate-spin text-muted-foreground" />
          </div>
        )}
        {error && !items && <p className="py-20 text-center text-muted-foreground">{error}</p>}
        {items && shown.length === 0 && (
          <div className="rounded-3xl border border-dashed py-20 text-center">
            <p className="font-display text-3xl">{items.length ? "No matches." : "The gallery is waiting."}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              {items.length ? "Try another word." : "Share a project and switch on “List in Explore” to be the first."}
            </p>
          </div>
        )}
        <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((p, i) => (
            <FeedCard key={p.id} item={p} index={i} sort={sort ?? undefined} likes={likes} onLikeChange={onLikeChange} />
          ))}
        </div>
      </div>
    </div>
  );
}
