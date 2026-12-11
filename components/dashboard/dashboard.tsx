"use client";

import { formatDistanceToNow } from "date-fns";
import { ArrowRightIcon, FlameIcon, KeyRoundIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { ProjectCard } from "@/components/dashboard/project-card";
import { FeedCard } from "@/components/explore/feed-card";
import { LandingComposer } from "@/components/marketing/landing-composer";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useModels } from "@/hooks/use-models";
import { useProjects } from "@/hooks/use-projects";
import { useUser } from "@/hooks/use-user";
import { fetchFeed, type FeedItem } from "@/lib/explore";

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return "Burning the midnight oil";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

const RECENT = 3;

/** Signed-in home: start something new, jump back into recent work, see what the community likes. */
export function Dashboard() {
  const { profile } = useUser();
  const { projects, reload } = useProjects();
  const models = useModels();
  const noKeys = models !== null && Object.keys(models.available).length === 0;
  const [hello, setHello] = useState("Hello");
  const [trending, setTrending] = useState<{ items: FeedItem[]; likes: boolean } | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- time-of-day greeting must be computed on the client
    setHello(greeting());
    fetchFeed("trending", 3)
      .then(setTrending)
      .catch(() => setTrending({ items: [], likes: false }));
  }, []);

  const firstName = profile?.display_name?.split(" ")[0];
  const recent = (projects ?? []).slice(0, RECENT);
  const published = (projects ?? []).filter((p) => p.deploy_url).length;
  const last = projects?.[0];

  return (
    <div className="relative">
      <div className="bg-dots pointer-events-none absolute inset-x-0 top-0 h-[420px] [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <div className="pointer-events-none absolute left-1/2 top-40 h-72 w-[680px] -translate-x-1/2 rounded-full bg-brand/10 blur-[120px]" />

      <div className="relative mx-auto max-w-6xl px-4 py-10 md:px-8 md:py-14">
        <section className="mx-auto max-w-3xl">
          <div className="label-mono animate-rise">
            {projects
              ? `${projects.length} project${projects.length === 1 ? "" : "s"}${published ? ` · ${published} live` : ""}${
                  last ? ` · last edit ${formatDistanceToNow(new Date(last.updated_at), { addSuffix: true })}` : ""
                }`
              : "Your studio"}
          </div>
          <h1 className="font-display animate-rise mt-3 text-5xl leading-none md:text-6xl [animation-delay:60ms]">
            {hello}
            {firstName ? (
              <>
                , <em className="text-ember">{firstName}</em>.
              </>
            ) : (
              "."
            )}
          </h1>
          <p className="animate-rise mt-3 text-muted-foreground [animation-delay:120ms]">What are we making today?</p>

          {noKeys && (
            <div className="animate-rise mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
              <KeyRoundIcon className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span className="min-w-0 flex-1">
                <span className="font-medium">Connect a model to start building.</span>{" "}
                <span className="text-muted-foreground">Add a key from Anthropic, OpenAI, Google or any other supported provider.</span>
              </span>
              <Button size="sm" asChild className="rounded-full">
                <Link href="/settings?tab=keys">Add API key</Link>
              </Button>
            </div>
          )}

          <div className="animate-rise mt-7 [animation-delay:180ms]">
            <LandingComposer variant="chat" />
          </div>
        </section>

        {(projects === null || recent.length > 0) && (
          <section className="mt-16">
            <SectionHead label="Jump back in" title="Recent projects" href="/projects" cta={`All projects${projects ? ` (${projects.length})` : ""}`} />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {projects === null
                ? Array.from({ length: RECENT }).map((_, i) => <Skeleton key={i} className="aspect-[16/12] rounded-2xl" />)
                : recent.map((p, i) => <ProjectCard key={p.id} project={p} onChanged={reload} index={i} />)}
            </div>
          </section>
        )}

        {trending && trending.items.length > 0 && (
          <section className="mt-16">
            <SectionHead
              label={
                <span className="flex items-center gap-1.5">
                  <FlameIcon className="size-3 text-ember" /> {trending.likes ? "Trending this month" : "Fresh from the community"}
                </span>
              }
              title="From the community"
              href="/explore"
              cta="Explore"
            />
            <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {trending.items.map((item, i) => (
                <FeedCard key={item.id} item={item} index={i} sort="trending" likes={trending.likes} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function SectionHead({ label, title, href, cta }: { label: React.ReactNode; title: string; href: string; cta: string }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        <div className="label-mono">{label}</div>
        <h2 className="font-display mt-1 text-3xl">{title}</h2>
      </div>
      <Link href={href} className="group flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground">
        {cta} <ArrowRightIcon className="size-3.5 transition group-hover:translate-x-0.5" />
      </Link>
    </div>
  );
}
