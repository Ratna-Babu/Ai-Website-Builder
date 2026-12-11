"use client";

import { ArrowUpRightIcon, CheckIcon, ShuffleIcon } from "lucide-react";
import { useMemo, useState } from "react";

import { IDEA_CATEGORIES, IDEAS, type Idea, type IdeaCategory } from "@/lib/suggestions";
import { cn } from "@/lib/utils";

/** Per-category tint so cards are scannable at a glance. */
const TINT: Record<IdeaCategory, string> = {
  site: "bg-brand/12 text-brand",
  app: "bg-sky-500/12 text-sky-600 dark:text-sky-400",
  dashboard: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
  playful: "bg-fuchsia-500/12 text-fuchsia-600 dark:text-fuchsia-400",
};

type Props = {
  onPick: (idea: Idea) => void;
  /** "grid": cards under a hero composer. "list": compact rows (chat empty state). */
  layout?: "grid" | "list";
  count?: number;
  className?: string;
};

function shuffle<T>(list: T[]) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Round-robin across categories so the default "All" set shows a bit of everything. */
function interleave(list: Idea[]) {
  const groups = new Map<IdeaCategory, Idea[]>();
  for (const i of list) groups.set(i.category, [...(groups.get(i.category) ?? []), i]);
  const out: Idea[] = [];
  for (let round = 0; out.length < list.length; round++) for (const g of groups.values()) if (g[round]) out.push(g[round]);
  return out;
}
const DEFAULT_ORDER = interleave(IDEAS);

export function IdeaGallery({ onPick, layout = "grid", count = 6, className }: Props) {
  const [category, setCategory] = useState<IdeaCategory | "all">("all");
  // Deterministic first render (no hydration mismatch); shuffle only on request.
  const [order, setOrder] = useState<Idea[]>(DEFAULT_ORDER);
  const [picked, setPicked] = useState<string | null>(null);

  const shown = useMemo(() => order.filter((i) => category === "all" || i.category === category).slice(0, count), [order, category, count]);

  function pick(idea: Idea) {
    setPicked(idea.id);
    onPick(idea);
  }

  return (
    <div className={className}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="label-mono">Start from an idea</span>
        <div className="scrollbar-none flex min-w-0 gap-1 overflow-x-auto" role="tablist" aria-label="Idea categories">
          {IDEA_CATEGORIES.map((c) => (
            <button
              key={c.id}
              role="tab"
              aria-selected={category === c.id}
              onClick={() => setCategory(c.id)}
              className={cn(
                "shrink-0 rounded-full px-2.5 py-1 text-xs transition",
                category === c.id ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {c.label}
            </button>
          ))}
        </div>
        <button
          onClick={() => setOrder(shuffle(IDEAS))}
          className="ml-auto flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground"
        >
          <ShuffleIcon className="size-3.5" /> Shuffle
        </button>
      </div>

      <div className={cn("mt-3", layout === "grid" ? "grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3" : "space-y-2")}>
        {shown.map((idea, i) => {
          const active = picked === idea.id;
          const Icon = idea.icon;
          return (
            <button
              key={idea.id}
              onClick={() => pick(idea)}
              style={{ animationDelay: `${i * 35}ms` }}
              className={cn(
                "group animate-rise relative flex w-full items-start gap-3 rounded-2xl border bg-card/70 p-3 text-left backdrop-blur transition duration-200",
                "hover:-translate-y-0.5 hover:border-brand/40 hover:bg-card hover:shadow-[0_14px_34px_-22px_color-mix(in_oklch,var(--foreground)_60%,transparent)]",
                active && "border-brand/60 bg-brand/5 ring-1 ring-brand/30",
              )}
            >
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl transition group-hover:scale-105", TINT[idea.category])}>
                <Icon className="size-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-sm font-medium">
                  <span className="truncate">{idea.label}</span>
                </span>
                <span className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{idea.blurb}</span>
              </span>
              <span
                className={cn(
                  "mt-0.5 grid size-6 shrink-0 place-items-center rounded-full transition",
                  active ? "bg-brand text-brand-foreground" : "text-muted-foreground opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100",
                )}
                aria-hidden
              >
                {active ? <CheckIcon className="size-3.5" /> : <ArrowUpRightIcon className="size-4" />}
              </span>
            </button>
          );
        })}
      </div>
      {picked && (
        <p className="animate-rise mt-2.5 px-1 text-xs text-muted-foreground">
          Added to your brief — tweak anything, hit <span className="font-medium text-foreground">Sharpen</span> for more detail, or build it as is.
        </p>
      )}
    </div>
  );
}
