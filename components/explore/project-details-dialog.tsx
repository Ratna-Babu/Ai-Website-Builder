"use client";

import { format, formatDistanceToNow } from "date-fns";
import { CalendarIcon, CpuIcon, ExternalLinkIcon, FlameIcon, MaximizeIcon, UserRoundIcon, XIcon } from "lucide-react";

import { Thumb } from "@/components/dashboard/project-card";
import { LikeButton } from "@/components/explore/like-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { getModelInfo, parseModelRef, PROVIDER_MAP } from "@/lib/ai/registry";
import type { FeedItem } from "@/lib/explore";

type Props = {
  item: FeedItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  likes: boolean;
  like: { liked: boolean; count: number };
  onLikeChange: (liked: boolean, count: number) => void;
};

function modelLabel(ref?: string | null) {
  if (!ref) return null;
  const info = getModelInfo(ref);
  const parsed = parseModelRef(ref);
  const provider = parsed ? (PROVIDER_MAP[parsed.provider]?.name ?? parsed.provider) : null;
  const name = info?.label ?? parsed?.modelId ?? ref;
  return { name, provider };
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

/** The popup shown when someone clicks a project in Explore. */
export function ProjectDetailsDialog({ item, open, onOpenChange, likes, like, onLikeChange }: Props) {
  const model = modelLabel(item.model);
  const owner = item.is_mine ? "You" : (item.owner_name ?? null);
  const href = `/share/${item.share_slug}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="max-h-[92vh] gap-0 overflow-y-auto p-0 sm:max-w-2xl">
        {/* Readable on any thumbnail, light or dark. */}
        <DialogClose
          className="absolute right-3 top-3 z-10 grid size-8 place-items-center rounded-full bg-black/55 text-white backdrop-blur-md transition hover:bg-black/75"
          aria-label="Close"
        >
          <XIcon className="size-4" />
        </DialogClose>
        {/* Preview shot — also opens the full preview. */}
        <a href={href} className="group/shot relative block overflow-hidden rounded-t-xl border-b" aria-label={`Open the full preview of ${item.title}`}>
          <div className="aspect-[16/10] max-h-[46vh] w-full sm:aspect-[2/1]">
            <Thumb project={item} />
          </div>
          <span className="absolute inset-0 grid place-items-center bg-black/0 opacity-0 transition group-hover/shot:bg-black/35 group-hover/shot:opacity-100">
            <span className="flex items-center gap-2 rounded-full bg-background/95 px-4 py-2 text-sm font-medium shadow-lg">
              <MaximizeIcon className="size-4" /> Full preview
            </span>
          </span>
        </a>

        <div className="space-y-5 p-6">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <DialogTitle className="text-xl leading-tight">{item.title}</DialogTitle>
              <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                {item.owner_avatar && !item.is_mine ? (
                  // eslint-disable-next-line @next/next/no-img-element -- remote OAuth avatar
                  <img src={item.owner_avatar} alt="" className="size-6 rounded-full border object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <span className="grid size-6 place-items-center rounded-full border bg-muted text-[10px] font-semibold text-foreground">
                    {owner && owner !== "You" ? initials(owner) : <UserRoundIcon className="size-3.5" />}
                  </span>
                )}
                <span>
                  by <span className="font-medium text-foreground">{owner ?? "an anonymous maker"}</span>
                </span>
              </div>
            </div>
            {likes && (
              <LikeButton projectId={item.id} count={like.count} liked={like.liked} mine={item.is_mine} onChange={onLikeChange} className="shrink-0" />
            )}
          </div>

          <DialogDescription asChild>
            <div className="text-sm leading-relaxed text-foreground/85">
              {item.description ? (
                <p className="line-clamp-5 whitespace-pre-line">{item.description}</p>
              ) : (
                <p className="text-muted-foreground">No description yet. Open the preview to see it in action.</p>
              )}
            </div>
          </DialogDescription>

          <dl className="grid gap-3 rounded-xl border bg-surface p-4 text-sm sm:grid-cols-3">
            <div className="min-w-0">
              <dt className="label-mono flex items-center gap-1.5">
                <CpuIcon className="size-3" /> Built with
              </dt>
              <dd className="mt-1 truncate font-medium" title={item.model ?? undefined}>
                {model ? model.name : "Unknown model"}
              </dd>
              {model?.provider && <dd className="truncate text-[12px] text-muted-foreground">{model.provider}</dd>}
            </div>
            <div>
              <dt className="label-mono flex items-center gap-1.5">
                <CalendarIcon className="size-3" /> Updated
              </dt>
              <dd className="mt-1 font-medium">{formatDistanceToNow(new Date(item.updated_at), { addSuffix: true })}</dd>
              {item.created_at && <dd className="text-[12px] text-muted-foreground">Created {format(new Date(item.created_at), "d MMM yyyy")}</dd>}
            </div>
            <div>
              <dt className="label-mono flex items-center gap-1.5">
                <FlameIcon className="size-3" /> Likes
              </dt>
              <dd className="mt-1 font-medium tabular-nums">{likes ? like.count : "—"}</dd>
              {likes && item.recent_likes > 0 && <dd className="text-[12px] text-muted-foreground">{item.recent_likes} this month</dd>}
            </div>
          </dl>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button asChild variant="outline" className="rounded-full">
              <a href={href} target="_blank" rel="noopener">
                <ExternalLinkIcon /> Open in new tab
              </a>
            </Button>
            <Button asChild className="rounded-full">
              <a href={href}>
                <MaximizeIcon /> Show full preview
              </a>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
