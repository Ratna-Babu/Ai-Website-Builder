"use client";

import { formatDistanceToNow } from "date-fns";
import { ArrowUpRightIcon, FlameIcon, InfoIcon } from "lucide-react";
import { useState } from "react";

import { Thumb } from "@/components/dashboard/project-card";
import { LikeButton } from "@/components/explore/like-button";
import { ProjectDetailsDialog } from "@/components/explore/project-details-dialog";
import type { FeedItem, FeedSort } from "@/lib/explore";
import { cn } from "@/lib/utils";

type Props = {
  item: FeedItem;
  index?: number;
  /** Ranking shown as a numeral (featured section). */
  rank?: number;
  sort?: FeedSort;
  likes: boolean;
  onLikeChange?: (id: string, liked: boolean, count: number) => void;
  size?: "default" | "large";
};

/**
 * One gallery card. A click opens a details popup (owner, model, description,
 * full-preview buttons); ctrl/cmd/middle-click still opens the page itself.
 * The link and the like button are siblings (not nested), so the markup stays
 * valid and clicking the heart never opens the project.
 */
export function FeedCard({ item, index = 0, rank, sort, likes, onLikeChange, size = "default" }: Props) {
  const [open, setOpen] = useState(false);
  // Card and popup share one like state, even where the parent doesn't track likes.
  const [like, setLike] = useState({ liked: item.liked_by_me, count: item.like_count });
  const [prev, setPrev] = useState({ liked: item.liked_by_me, count: item.like_count });
  if (prev.liked !== item.liked_by_me || prev.count !== item.like_count) {
    setPrev({ liked: item.liked_by_me, count: item.like_count });
    setLike({ liked: item.liked_by_me, count: item.like_count });
  }
  const changeLike = (liked: boolean, count: number) => {
    setLike({ liked, count });
    onLikeChange?.(item.id, liked, count);
  };

  return (
    <article className="group animate-rise relative" style={{ animationDelay: `${Math.min(index, 9) * 40}ms` }}>
      <a
        href={`/share/${item.share_slug}`}
        className="block"
        aria-label={`${item.title}: show details`}
        aria-haspopup="dialog"
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
          e.preventDefault();
          setOpen(true);
        }}
      >
        <div className="overflow-hidden rounded-2xl border bg-card transition duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_24px_50px_-28px_color-mix(in_oklch,var(--foreground)_70%,transparent)]">
          <div className="flex items-center gap-1.5 border-b bg-surface px-3 py-2">
            <span className="size-2 rounded-full bg-foreground/15" />
            <span className="size-2 rounded-full bg-foreground/15" />
            <span className="size-2 rounded-full bg-foreground/15" />
            <span className="ml-auto flex items-center gap-1 font-mono text-[10px] text-muted-foreground opacity-0 transition group-hover:opacity-100">
              <InfoIcon className="size-3" /> details
            </span>
          </div>
          <div className="aspect-[16/10] overflow-hidden">
            <Thumb project={item} />
          </div>
        </div>
        <div className="flex items-start gap-3 px-1 pt-3">
          {rank !== undefined && (
            <span className={cn("font-display leading-none text-muted-foreground/60", size === "large" ? "text-5xl" : "text-4xl")} aria-hidden>
              {String(rank).padStart(2, "0")}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <h3 className={cn("truncate font-medium", size === "large" && "text-lg")}>{item.title}</h3>
            <p className="label-mono mt-1 flex items-center gap-1.5 normal-case tracking-normal">
              {(item.is_mine || item.owner_name) && (
                <span className="max-w-[45%] truncate">
                  by {item.is_mine ? "you" : item.owner_name} ·
                </span>
              )}
              {sort === "trending" && item.recent_likes > 0 ? (
                <>
                  <FlameIcon className="size-3 text-ember" />
                  {item.recent_likes} {item.recent_likes === 1 ? "like" : "likes"} this month
                </>
              ) : (
                <>updated {formatDistanceToNow(new Date(item.updated_at), { addSuffix: true })}</>
              )}
            </p>
          </div>
          {!likes && <ArrowUpRightIcon className="mt-1 size-4 text-muted-foreground transition group-hover:text-brand" />}
        </div>
      </a>
      {likes && (
        <LikeButton
          variant="overlay"
          projectId={item.id}
          count={like.count}
          liked={like.liked}
          mine={item.is_mine}
          onChange={changeLike}
          className="absolute right-3 top-12 z-10"
        />
      )}
      <ProjectDetailsDialog item={item} open={open} onOpenChange={setOpen} likes={likes} like={like} onLikeChange={changeLike} />
    </article>
  );
}
