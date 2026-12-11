"use client";

import { ArrowRightIcon, FlameIcon, HeartIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { FeedCard } from "@/components/explore/feed-card";
import { Button } from "@/components/ui/button";
import { fetchFeed, TRENDING_DAYS, type FeedItem } from "@/lib/explore";
import { cn } from "@/lib/utils";

type Tab = "trending" | "top";
const COUNT = 6;

/** Landing-page shelf: the most liked community builds, this month or all time. */
export function FeaturedBuilds() {
  const [tab, setTab] = useState<Tab>("trending");
  const [data, setData] = useState<Partial<Record<Tab, FeedItem[]>>>({});
  const [likes, setLikes] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (data[tab]) return;
    let live = true;
    fetchFeed(tab, COUNT)
      .then((r) => {
        if (!live) return;
        setLikes(r.likes);
        setData((d) => ({ ...d, [tab]: r.items }));
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [tab, data]);

  const onLikeChange = useCallback((id: string, liked: boolean, count: number) => {
    // The other tab's counts are stale now; refetch it next time it opens.
    setData((d) => {
      const next: Partial<Record<Tab, FeedItem[]>> = {};
      next[tab] = d[tab]?.map((p) => (p.id === id ? { ...p, liked_by_me: liked, like_count: count } : p));
      return next;
    });
  }, [tab]);

  if (failed) return null;
  const items = data[tab];

  return (
    <section id="featured" className="mx-auto max-w-6xl scroll-mt-24 px-4 pb-24">
      <div className="mb-10 flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
        <div>
          <div className="label-mono">Featured · from the community</div>
          <h2 className="font-display mt-3 text-5xl leading-[0.95] md:text-6xl">
            {likes ? (
              <>
                Loved <em className="text-ember">{tab === "trending" ? "this month" : "of all time"}</em>.
              </>
            ) : (
              <>
                Fresh off the <em className="text-ember">forge</em>.
              </>
            )}
          </h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-foreground">
            Real apps people built here and shared. Open one live, read the code, fork it into your own studio
            {likes ? " — and heart the ones you love." : "."}
          </p>
        </div>
        {likes && (
          <div className="flex rounded-full border bg-card p-1" role="tablist" aria-label="Featured period">
            {(
              [
                ["trending", "This month", FlameIcon],
                ["top", "All time", HeartIcon],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={cn(
                  "flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm transition",
                  tab === id ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className={cn("size-3.5", tab === id && id === "trending" && "text-ember")} />
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {!items ? (
        <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="space-y-3">
              <div className="aspect-[16/11] animate-pulse rounded-2xl border bg-muted/60" />
              <div className="h-4 w-2/3 animate-pulse rounded bg-muted/60" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-dashed px-6 py-16 text-center">
          <p className="font-display text-3xl">The shelf is empty — for now.</p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
            Build something, open Share, and switch on “List in Explore”. The most loved builds land here.
          </p>
        </div>
      ) : (
        <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((p, i) => (
            <FeedCard key={p.id} item={p} index={i} rank={likes ? i + 1 : undefined} sort={tab} likes={likes} onLikeChange={onLikeChange} />
          ))}
        </div>
      )}

      <div className="mt-10 flex items-center justify-between gap-4 border-t pt-6">
        <span className="label-mono">
          {likes && tab === "trending" ? `Ranked by likes in the last ${TRENDING_DAYS} days` : likes ? "Ranked by total likes" : "Newest listed builds"}
        </span>
        <Button asChild variant="outline" className="rounded-full">
          <Link href={likes && tab === "top" ? "/explore?sort=top" : "/explore"}>
            Explore all <ArrowRightIcon />
          </Link>
        </Button>
      </div>
    </section>
  );
}
