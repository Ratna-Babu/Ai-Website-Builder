"use client";

import { StarIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { GITHUB_URL } from "@/lib/github-repo";
import { cn } from "@/lib/utils";

/** Shared across mounts so navigating between pages doesn't refetch. */
let starsPromise: Promise<number | null> | null = null;
function loadStars() {
  starsPromise ??= fetch("/api/github")
    .then((r) => (r.ok ? r.json() : { stars: null }))
    .then((d: { stars: number | null }) => d.stars)
    .catch(() => null)
    .then((n) => {
      if (n === null) starsPromise = null; // retry on the next mount instead of remembering the miss
      return n;
    });
  return starsPromise;
}

function formatStars(n: number) {
  if (n < 1000) return String(n);
  return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0).replace(/\.0$/, "")}k`;
}

function GithubMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M12 .5a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.2c-3.3.7-4-1.4-4-1.4-.6-1.4-1.4-1.8-1.4-1.8-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.6 18.3 5 18.3 5c.7 1.7.3 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .5Z" />
    </svg>
  );
}

/** "★ Star · 1.2k" link to the project's GitHub repo. */
export function GithubStars({ className }: { className?: string }) {
  const [stars, setStars] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    loadStars().then((n) => alive && setStars(n));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <a
      href={GITHUB_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={stars === null ? "Star Forgely on GitHub" : `Star Forgely on GitHub — ${stars} stars`}
      className={cn(
        "group flex h-8 items-center overflow-hidden rounded-full border bg-card text-[12.5px] font-medium shadow-sm transition hover:border-foreground/25",
        className,
      )}
    >
      <span className="flex items-center gap-1.5 px-2.5">
        <GithubMark className="size-3.5" />
        <span className="hidden sm:inline">Star</span>
      </span>
      {stars !== null && (
        <span className="animate-rise hidden h-full sm:flex items-center gap-1 border-l bg-muted/60 px-2.5 tabular-nums text-muted-foreground transition group-hover:text-foreground">
          <StarIcon className="size-3 fill-brand text-brand transition-transform group-hover:scale-110" />
          {formatStars(stars)}
        </span>
      )}
    </a>
  );
}
