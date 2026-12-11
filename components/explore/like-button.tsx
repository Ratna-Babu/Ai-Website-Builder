"use client";

import { HeartIcon } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useUser } from "@/hooks/use-user";
import { setLiked } from "@/lib/explore";
import { cn } from "@/lib/utils";
import { notifyError } from "@/lib/notify";

type Props = {
  projectId: string;
  count: number;
  liked: boolean;
  /** Your own project: still likeable, just labelled as yours. */
  mine?: boolean;
  /** Called after a successful toggle with the new state. */
  onChange?: (liked: boolean, count: number) => void;
  variant?: "overlay" | "pill";
  className?: string;
};

export function LikeButton({ projectId, count, liked, mine, onChange, variant = "pill", className }: Props) {
  const { user, loading } = useUser();
  const pathname = usePathname();
  const router = useRouter();
  const [state, setState] = useState({ liked, count });
  const [pending, setPending] = useState(false);
  const [popKey, setPopKey] = useState(0);
  const [prev, setPrev] = useState({ liked, count });

  // Follow the parent when it reloads the feed (e.g. after switching tabs).
  if (prev.liked !== liked || prev.count !== count) {
    setPrev({ liked, count });
    setState({ liked, count });
  }

  async function toggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (pending || loading) return;
    if (!user) {
      toast("Sign in to like projects", {
        action: { label: "Sign in", onClick: () => router.push(`/login?next=${encodeURIComponent(pathname ?? "/explore")}`) },
      });
      return;
    }
    const next = { liked: !state.liked, count: Math.max(0, state.count + (state.liked ? -1 : 1)) };
    const before = state;
    setState(next);
    if (next.liked) setPopKey((k) => k + 1);
    setPending(true);
    try {
      await setLiked(projectId, user.id, next.liked);
      onChange?.(next.liked, next.count);
    } catch (err) {
      setState(before);
      notifyError(err);
    } finally {
      setPending(false);
    }
  }

  const label = state.liked ? "Unlike" : mine ? "Like your own project" : "Like";
  const button = (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={state.liked}
      aria-label={`${label} · ${state.count} ${state.count === 1 ? "like" : "likes"}`}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full font-medium tabular-nums transition",
        variant === "overlay"
          ? "border border-white/20 bg-black/55 px-2.5 py-1 text-[12px] text-white backdrop-blur-md hover:bg-black/70"
          : "border bg-card px-3 py-1.5 text-sm hover:border-rose-400/60",
        state.liked && variant === "pill" && "border-rose-400/60 bg-rose-500/10 text-rose-600 dark:text-rose-400",
        className,
      )}
    >
      <HeartIcon
        key={popKey}
        className={cn(
          "size-3.5 transition-colors",
          variant === "pill" && "size-4",
          state.liked ? "animate-heart-pop fill-rose-500 text-rose-500" : variant === "overlay" ? "text-white" : "text-muted-foreground",
        )}
      />
      {state.count}
    </button>
  );

  if (!mine) return button;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent>{state.liked ? "You liked your own project" : "Your project — you can like it too"}</TooltipContent>
    </Tooltip>
  );
}
