import { ArrowRightIcon, CheckIcon } from "lucide-react";
import Link from "next/link";

import { LogoMark } from "@/components/logo";
import { BuildReel } from "@/components/marketing/build-reel";
import { FeaturedBuilds } from "@/components/marketing/featured";
import { LandingComposer } from "@/components/marketing/landing-composer";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { PROVIDERS } from "@/lib/ai/registry";
import { APP_NAME } from "@/lib/config";

function SpecCell({
  n,
  label,
  title,
  body,
  className = "",
  children,
}: {
  n: string;
  label: string;
  title: string;
  body: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-card p-6 transition hover:border-brand/30 ${className}`}>
      <div className="label-mono flex items-center gap-2">
        <span className="text-brand">§{n}</span> {label}
      </div>
      <h3 className="font-display mt-4 text-[28px] leading-[1.05]">{title}</h3>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">{body}</p>
      {children && <div className="mt-6 flex-1">{children}</div>}
    </div>
  );
}

function VisualEditDemo() {
  return (
    <div className="relative rounded-xl border bg-background p-4">
      <div className="relative inline-block">
        <span className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-foreground">Start free trial</span>
        <span className="pointer-events-none absolute -inset-1.5 rounded-xl border-2 border-brand" />
        <span className="absolute -top-6 left-0 rounded bg-brand px-1.5 py-0.5 font-mono text-[10px] text-brand-foreground">button</span>
      </div>
      <div className="mt-5 flex items-center gap-1.5">
        {["#f0772e", "#0ea5e9", "#22c55e", "#a855f7", "#111"].map((c, i) => (
          <span key={c} className={`size-5 rounded-md border ${i === 0 ? "ring-2 ring-brand ring-offset-2 ring-offset-background" : ""}`} style={{ background: c }} />
        ))}
        <span className="ml-2 font-mono text-[10px] text-muted-foreground">bg-orange-500 → src/Hero.tsx:24</span>
      </div>
    </div>
  );
}

function HistoryDemo() {
  const items = ["Landing page", "Add pricing toggle", "Darker hero", "Restored: Add pricing toggle"];
  return (
    <ol className="relative space-y-3 border-l pl-4">
      {items.map((x, i) => (
        <li key={x} className="relative text-sm">
          <span className={`absolute -left-[21px] top-1.5 size-2.5 rounded-full border-2 border-card ${i === items.length - 1 ? "bg-brand" : "bg-muted-foreground/40"}`} />
          <span className="font-mono text-[10px] text-muted-foreground">v{i + 1}</span> <span className={i === items.length - 1 ? "" : "text-muted-foreground"}>{x}</span>
        </li>
      ))}
    </ol>
  );
}

function KeysDemo() {
  return (
    <div className="flex flex-wrap gap-2">
      {PROVIDERS.slice(0, 6).map((p, i) => (
        <span key={p.id} className="flex items-center gap-1.5 rounded-full border bg-background px-3 py-1 text-xs">
          <span className={`size-1.5 rounded-full ${i < 3 ? "bg-signal" : "bg-muted-foreground/30"}`} />
          {p.name}
          {i < 3 && <span className="font-mono text-[10px] text-muted-foreground">••••{["a91f", "x2kq", "7bd0"][i]}</span>}
        </span>
      ))}
    </div>
  );
}

function TerminalDemo() {
  return (
    <div className="rounded-xl border bg-[oklch(0.16_0.006_60)] p-4 font-mono text-[11px] leading-relaxed text-[oklch(0.85_0.01_85)]">
      <div className="text-[oklch(0.6_0.01_85)]">$ npm install</div>
      <div>added 182 packages in 9s</div>
      <div className="text-[oklch(0.6_0.01_85)]">$ npm run dev</div>
      <div>
        <span className="text-[oklch(0.86_0.19_130)]">VITE v5.4</span> ready in 412 ms
      </div>
      <div>➜ Local: http://localhost:5173/</div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      <SiteHeader />

      <main className="flex-1">
        {/* ── Hero ───────────────────────────────────────────── */}
        <section className="relative">
          <div className="bg-dots pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_30%,black,transparent)]" />
          <div className="pointer-events-none absolute left-1/2 top-[55%] h-[420px] w-[1000px] -translate-x-1/2 rounded-full bg-brand/15 blur-[140px]" />
          <div className="relative mx-auto max-w-4xl px-4 pb-24 pt-16 md:pt-24">
            <div className="animate-rise flex justify-center">
              <span className="label-mono flex items-center gap-2 rounded-full border bg-background/70 px-3 py-1.5 backdrop-blur">
                <span className="size-1.5 animate-pulse-ring rounded-full bg-signal" />
                Any model · Your keys · Live in your browser
              </span>
            </div>
            <h1 className="font-display animate-rise mt-8 text-center text-[clamp(3.4rem,10vw,7.5rem)] leading-[0.9] tracking-tight [animation-delay:80ms]">
              Make the <em className="text-ember">thing</em>.
            </h1>
            <p className="animate-rise mx-auto mt-6 max-w-xl text-center text-lg leading-relaxed text-muted-foreground [animation-delay:160ms]">
              Write a sentence or drop a screenshot. {APP_NAME} writes a real React app, runs it next to your chat, and lets you
              shape it by talking or by clicking.
            </p>
            <div className="animate-rise mx-auto mt-10 max-w-3xl [animation-delay:240ms]">
              <LandingComposer />
            </div>
          </div>
        </section>

        {/* ── Reel ───────────────────────────────────────────── */}
        <section id="reel" className="mx-auto max-w-6xl scroll-mt-24 px-4 pb-24">
          <div className="mb-8 flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
            <div>
              <div className="label-mono">The loop</div>
              <h2 className="font-display mt-3 text-5xl leading-none md:text-6xl">
                Brief in. <em className="text-muted-foreground">Product out.</em>
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
              Files stream into the editor as they&apos;re written, dependencies install themselves, and the site appears as
              each file lands. Then keep talking: a follow-up rewrites only what changes and hot-reloads in seconds.
            </p>
          </div>
          <BuildReel />
        </section>

        {/* ── Models marquee ─────────────────────────────────── */}
        <section id="models" className="scroll-mt-24 border-y bg-surface py-10">
          <div className="label-mono mb-6 text-center">Bring whichever model you trust</div>
          <div className="relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]">
            <div className="animate-marquee flex w-max gap-12">
              {[...PROVIDERS, ...PROVIDERS].map((p, i) => (
                <span key={i} className="font-display whitespace-nowrap text-4xl text-foreground/80">
                  {p.name}
                  <span className="ml-12 text-brand">✦</span>
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* ── Spec sheet ─────────────────────────────────────── */}
        <section id="spec" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-24">
          <div className="mb-12 max-w-2xl">
            <div className="label-mono">Spec sheet</div>
            <h2 className="font-display mt-3 text-5xl leading-[0.95] md:text-6xl">
              Everything a builder should do — <em className="text-ember">and a few it shouldn&apos;t be able to.</em>
            </h2>
          </div>
          <div className="grid gap-4 md:grid-cols-6">
            <SpecCell
              n="01"
              label="Visual editing"
              title="Click it. Change it."
              body="Select anything in the preview to recolor, resize, rewrite or reorder it. Every change lands in your source code, not a layer on top."
              className="md:col-span-4"
            >
              <VisualEditDemo />
            </SpecCell>
            <SpecCell n="02" label="Runtime" title="A real dev server, in the tab." body="Node, npm and Vite run in WebContainers. No cloud VM, no waiting." className="md:col-span-2">
              <TerminalDemo />
            </SpecCell>
            <SpecCell
              n="03"
              label="Bring your own key"
              title="Nine providers. One picker."
              body="Claude, GPT, Gemini, Grok, DeepSeek, Mistral, Groq, OpenRouter, or any OpenAI-compatible server. Keys are encrypted at rest."
              className="md:col-span-3"
            >
              <KeysDemo />
            </SpecCell>
            <SpecCell
              n="04"
              label="Version history"
              title="Nothing is ever lost."
              body="Every AI turn is a snapshot. Restore any version — restoring is itself a new version."
              className="md:col-span-3"
            >
              <HistoryDemo />
            </SpecCell>
            {[
              ["05", "Image → site", "Paste a screenshot.", "Vision models turn mockups, sketches and competitor pages into working components."],
              ["06", "Share & fork", "Send a link.", "Public read-only previews anyone can open, inspect and fork into their own studio."],
              ["07", "Self-healing", "Errors fix themselves.", "Build and runtime errors are caught and sent back to the model automatically — or one click away."],
              ["08", "Plan mode", "Think before you build.", "Discuss ideas, debug, or draft a plan without touching code — then build it in one click."],
              ["09", "Publish", "Live in one click.", "A production build runs in your browser and ships to your own Netlify account."],
              ["10", "Project knowledge", "Say it once.", "Brand, tone and rules the AI follows on every message in a project."],
            ].map(([n, label, title, body]) => (
              <SpecCell key={n} n={n} label={label} title={title} body={body} className="md:col-span-2" />
            ))}
          </div>
        </section>

        {/* ── Featured community builds ──────────────────────── */}
        <FeaturedBuilds />

        {/* ── CTA ────────────────────────────────────────────── */}
        <section className="px-4 pb-24">
          <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-foreground px-8 py-16 text-background md:px-16">
            <div className="bg-dots pointer-events-none absolute inset-0 opacity-20" />
            <div className="pointer-events-none absolute -right-20 -top-20 size-80 rounded-full bg-brand/40 blur-[100px]" />
            <div className="relative grid items-end gap-10 md:grid-cols-[1.4fr_1fr]">
              <h2 className="font-display text-5xl leading-[0.95] md:text-7xl">
                Your next idea is <em className="text-brand">one sentence</em> away.
              </h2>
              <div className="space-y-5">
                <ul className="space-y-2 text-sm text-background/70">
                  {["Free to start with your own API key", "Real code you can download", "No credit card, no setup"].map((x) => (
                    <li key={x} className="flex items-center gap-2">
                      <CheckIcon className="size-4 text-brand" /> {x}
                    </li>
                  ))}
                </ul>
                <Button size="lg" asChild className="h-11 rounded-full bg-brand px-6 text-brand-foreground hover:bg-brand/90">
                  <Link href="/signup">
                    Open your studio <ArrowRightIcon />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-8 text-sm text-muted-foreground">
          <LogoMark className="size-5" />
          <span className="font-display text-lg text-foreground">{APP_NAME}</span>
          <span className="label-mono ml-auto">Next.js · Supabase · WebContainers</span>
        </div>
      </footer>
    </div>
  );
}
