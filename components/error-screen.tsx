"use client";

import { AlertTriangleIcon, HomeIcon, RotateCwIcon, WifiOffIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";

type Props = {
  error: unknown;
  retry: () => void;
  /** Headline; defaults to a generic one. */
  title?: string;
  /** Extra reassurance, e.g. "Your work is saved." */
  note?: string;
  /** Where "Go back" leads. */
  homeHref?: string;
  homeLabel?: string;
};

/** Stale JS after a redeploy: only a full reload helps. */
function isChunkError(error: unknown) {
  const msg = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  return /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(msg);
}

/** Full-area fallback rendered by the route error boundaries. */
export function ErrorScreen({ error, retry, title, note, homeHref = "/", homeLabel = "Go home" }: Props) {
  const [offline, setOffline] = useState(false);
  const chunk = isChunkError(error);
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined;

  useEffect(() => {
    console.error(error);
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, [error]);

  const Icon = offline ? WifiOffIcon : AlertTriangleIcon;
  const heading = offline ? "You're offline" : chunk ? "A new version is available" : (title ?? "Something went wrong");
  const body = offline
    ? "Reconnect to the internet, then try again."
    : chunk
      ? "Forgely was updated while this page was open. Reload to get the latest version."
      : "An unexpected error stopped this page from loading. Trying again usually fixes it.";

  return (
    <div role="alert" className="flex min-h-[60vh] flex-1 items-center justify-center p-6">
      <div className="animate-rise w-full max-w-md text-center">
        <div className="mx-auto mb-5 grid size-12 place-items-center rounded-2xl border border-destructive/25 bg-destructive/10 text-destructive">
          <Icon className="size-5" />
        </div>
        <h1 className="text-xl font-semibold tracking-tight">{heading}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{body}</p>
        {note && <p className="mt-2 text-sm text-foreground/80">{note}</p>}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <Button className="rounded-full" onClick={() => (chunk ? window.location.reload() : retry())}>
            <RotateCwIcon /> {chunk ? "Reload" : "Try again"}
          </Button>
          <Button asChild variant="outline" className="rounded-full">
            <Link href={homeHref}>
              <HomeIcon /> {homeLabel}
            </Link>
          </Button>
        </div>
        {digest && (
          <p className="mt-6 font-mono text-[11px] text-muted-foreground/70">
            Error reference: <span className="select-all">{digest}</span>
          </p>
        )}
      </div>
    </div>
  );
}
