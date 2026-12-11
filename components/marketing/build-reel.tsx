"use client";

import { BellRingIcon, CheckIcon, Loader2Icon, LockIcon, SparklesIcon, StarIcon, UsersIcon, WandSparklesIcon, WavesIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

const BRIEF = "A landing page for Tidepool, a calm budgeting app. Warm paper tones, a serif display face and an ember accent, an app mockup in the hero, features, pricing and a testimonial.";
const FOLLOW_UP = "Default pricing to yearly and spotlight Plus.";
const FILES = [
  "src/App.tsx",
  "src/components/Nav.tsx",
  "src/components/Hero.tsx",
  "src/components/BalanceCard.tsx",
  "src/components/Features.tsx",
  "src/components/Pricing.tsx",
  "src/components/Testimonial.tsx",
  "src/components/Footer.tsx",
];

/** One tick = 400 ms; the whole loop is 24 s. */
const TICK = 400;
const TOTAL = 60;
/** The frame shown when motion is reduced: built, follow-up applied, pricing in view. */
const STILL = 36;

// Timeline (ticks)
const TYPE_END = 6;
const fileStart = (i: number) => 7 + i * 1.5;
const BUILT = fileStart(FILES.length); // 19
const FOLLOW_TYPE = [27, 31] as const;
const FOLLOW_WRITE = 32;
const FOLLOW_DONE = 34;

const BARS = [38, 62, 45, 80, 56, 92, 70];
const CATEGORIES = [
  { name: "Groceries", pct: 62, color: "bg-brand" },
  { name: "Rent", pct: 100, color: "bg-foreground/45" },
  { name: "Fun money", pct: 34, color: "bg-signal" },
];
const PRESS = ["Monzo Mag", "The Saver", "FINLY", "Calm Money", "Ledger Weekly"];
const FEATURES = [
  { icon: WandSparklesIcon, title: "Auto-sort", text: "Every transaction lands in the right pot. No tagging, ever.", tint: "bg-brand/15 text-brand" },
  { icon: BellRingIcon, title: "Gentle nudges", text: "A soft heads-up at 80% — never a red alarm.", tint: "bg-foreground/10 text-foreground" },
  { icon: UsersIcon, title: "Shared pots", text: "Split rent and groceries with flatmates, live.", tint: "bg-signal/15 text-signal" },
];

type Phase = "top" | "features" | "pricing" | "testimonial";

function phaseAt(t: number): Phase {
  if (t < 21) return "top";
  if (t < 25) return "features";
  if (t < 39) return "pricing";
  if (t < 45) return "testimonial";
  return "top";
}

/** A scripted, looping miniature of the real workspace: brief → files → live site → follow-up edit. */
export function BuildReel() {
  const [t, setT] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<Partial<Record<Phase, HTMLElement | null>>>({});

  // Run only while visible, and show a still frame when motion is reduced.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-off still frame
      setT(STILL);
      return;
    }
    let id: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (!id) id = setInterval(() => setT((v) => (v + 1) % TOTAL), TICK);
    };
    const stop = () => {
      if (id) clearInterval(id);
      id = null;
    };
    const io = new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop()), { threshold: 0.15 });
    if (rootRef.current) io.observe(rootRef.current);
    return () => {
      stop();
      io.disconnect();
    };
  }, []);

  // "Scroll" the mini site by moving its content (keeps the page itself still).
  const phase = phaseAt(t);
  useEffect(() => {
    const content = contentRef.current;
    const viewport = viewportRef.current;
    if (!content || !viewport) return;
    const el = phase === "top" ? null : sectionRefs.current[phase];
    const max = Math.max(0, content.scrollHeight - viewport.clientHeight);
    const y = el ? Math.min(max, Math.max(0, el.offsetTop - 16)) : 0;
    content.style.transform = `translateY(${-y}px)`;
  }, [phase]);

  const show = (from: number) => t >= from;
  const typed = BRIEF.slice(0, Math.min(BRIEF.length, Math.round((t / TYPE_END) * BRIEF.length)));
  const fileState = (i: number) => (t < fileStart(i) ? "hidden" : t < fileStart(i) + 1.5 ? "writing" : "done");
  const filesDone = FILES.filter((_, i) => fileState(i) === "done").length;
  const followTyped =
    t < FOLLOW_TYPE[0] ? "" : FOLLOW_UP.slice(0, Math.round(((t - FOLLOW_TYPE[0]) / (FOLLOW_TYPE[1] - FOLLOW_TYPE[0])) * FOLLOW_UP.length));
  const yearly = show(FOLLOW_DONE);
  const status = t < TYPE_END ? "listening" : t < BUILT ? "building" : t >= FOLLOW_WRITE && t < FOLLOW_DONE ? "editing" : "live";
  const reveal = (from: number, extra = "translate-y-3") => cn("transition-all duration-700 ease-out", show(from) ? "translate-y-0 opacity-100" : `${extra} opacity-0`);

  return (
    <div
      ref={rootRef}
      className="overflow-hidden rounded-2xl border bg-card shadow-[0_40px_120px_-50px_color-mix(in_oklch,var(--foreground)_60%,transparent)]"
    >
      {/* window chrome */}
      <div className="flex items-center gap-2 border-b bg-surface px-4 py-2.5">
        <span className="size-2.5 rounded-full bg-[#ff5f57]" />
        <span className="size-2.5 rounded-full bg-[#febc2e]" />
        <span className="size-2.5 rounded-full bg-[#28c840]" />
        <span className="label-mono ml-3">tidepool — workspace</span>
        <span className="ml-auto flex items-center gap-1.5 font-mono text-[10px] text-muted-foreground">
          <span className={cn("size-1.5 rounded-full", status === "live" ? "bg-signal animate-pulse-ring" : "bg-brand")} />
          {status}
        </span>
      </div>

      <div className="grid md:grid-cols-[300px_1fr]">
        {/* ── chat ─────────────────────────────────────── */}
        <div className="flex flex-col gap-3 border-b p-4 md:h-[540px] md:border-b-0 md:border-r">
          <div className="label-mono">Brief</div>
          <p className="min-h-[92px] rounded-xl bg-muted px-3 py-2.5 text-[13px] leading-relaxed">
            {typed}
            {t < TYPE_END && <span className="ml-0.5 inline-block h-3.5 w-[2px] translate-y-0.5 animate-blink bg-brand" />}
          </p>

          <div className={cn("rounded-xl border bg-background/60 p-2 transition-opacity duration-500", show(TYPE_END) ? "opacity-100" : "opacity-0")}>
            <div className="label-mono mb-1.5 flex items-center justify-between px-1">
              Build log
              <span className="text-foreground/60">
                {filesDone}/{FILES.length}
              </span>
            </div>
            <div className="mb-1.5 h-[3px] overflow-hidden rounded-full bg-muted">
              <div
                className={cn("h-full rounded-full transition-all duration-500", filesDone === FILES.length ? "bg-signal" : "bg-brand")}
                style={{ width: `${(filesDone / FILES.length) * 100}%` }}
              />
            </div>
            {t < 26 ? (
              FILES.map((f, i) => {
                const s = fileState(i);
                return (
                  <div
                    key={f}
                    className={cn(
                      "flex items-center gap-2 rounded-md px-1.5 py-[3px] font-mono text-[10.5px] transition-all duration-300",
                      s === "hidden" ? "translate-x-2 opacity-0" : "opacity-100",
                      s === "writing" && "bg-brand/10 text-foreground",
                      s === "done" && "text-muted-foreground",
                    )}
                  >
                    {s === "writing" ? <Loader2Icon className="size-3 shrink-0 animate-spin text-brand" /> : <CheckIcon className="size-3 shrink-0 text-signal" />}
                    <span className="truncate">{f}</span>
                  </div>
                );
              })
            ) : (
              <div className="flex items-center gap-2 px-1.5 py-1 font-mono text-[10.5px] text-muted-foreground">
                <CheckIcon className="size-3 text-signal" /> 8 files · v1 saved
              </div>
            )}
          </div>

          {/* the loop: a follow-up edit */}
          <div className={cn("space-y-2 transition-all duration-500", show(FOLLOW_TYPE[0]) ? "opacity-100" : "translate-y-2 opacity-0")}>
            <div className="label-mono">Follow-up</div>
            <p className="min-h-[40px] rounded-xl bg-muted px-3 py-2 text-[13px] leading-relaxed">
              {followTyped}
              {t >= FOLLOW_TYPE[0] && t < FOLLOW_TYPE[1] && <span className="ml-0.5 inline-block h-3.5 w-[2px] translate-y-0.5 animate-blink bg-brand" />}
            </p>
            <div
              className={cn(
                "flex items-center gap-2 rounded-md px-1.5 py-1 font-mono text-[10.5px] transition-all duration-300",
                show(FOLLOW_WRITE) ? "opacity-100" : "opacity-0",
                t >= FOLLOW_WRITE && t < FOLLOW_DONE ? "bg-brand/10 text-foreground" : "text-muted-foreground",
              )}
            >
              {t < FOLLOW_DONE ? <Loader2Icon className="size-3 animate-spin text-brand" /> : <CheckIcon className="size-3 text-signal" />}
              src/components/Pricing.tsx
              {yearly && <span className="ml-auto text-[10px] text-signal">v2</span>}
            </div>
          </div>
        </div>

        {/* ── preview ──────────────────────────────────── */}
        <div className="flex min-w-0 flex-col bg-background">
          <div className="flex items-center gap-2 border-b bg-surface px-3 py-1.5">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-full border bg-background px-3 py-1 font-mono text-[10px] text-muted-foreground">
              <LockIcon className="size-2.5 text-signal" /> tidepool.app
            </div>
          </div>

          <div ref={viewportRef} className="relative h-[460px] overflow-hidden md:h-[506px]">
            {!show(9) && (
              <div className="absolute inset-0 z-10 grid place-items-center bg-background">
                <span className="label-mono shimmer-text">{t < TYPE_END ? "waiting for a brief" : "generating your app"}</span>
              </div>
            )}

            <div ref={contentRef} className="text-foreground/80 transition-transform duration-[1400ms] ease-in-out will-change-transform">
              {/* nav */}
              <nav className={cn("flex items-center justify-between px-6 py-4", reveal(9, "-translate-y-2"))}>
                <div className="flex items-center gap-2 text-[13px] font-semibold text-foreground">
                  <span className="grid size-6 place-items-center rounded-lg bg-brand">
                    <WavesIcon className="size-3.5 text-brand-foreground" />
                  </span>
                  Tidepool
                </div>
                <div className="hidden items-center gap-4 text-[10.5px] text-muted-foreground sm:flex">
                  <span>Features</span>
                  <span>Pricing</span>
                  <span>Stories</span>
                  <span className="text-foreground/80">Log in</span>
                  <span className="rounded-full bg-foreground px-3 py-1 font-medium text-background">Start free</span>
                </div>
              </nav>

              {/* hero */}
              <section className="relative grid items-center gap-6 overflow-hidden px-6 pb-10 pt-6 sm:grid-cols-[1.05fr_1fr]">
                <div className="pointer-events-none absolute -right-10 -top-16 size-64 rounded-full bg-brand/20 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-20 left-10 size-56 rounded-full bg-brand/10 blur-3xl" />
                <div className={cn("relative", reveal(10))}>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-card px-2.5 py-0.5 text-[9.5px] text-brand">
                    <SparklesIcon className="size-2.5" /> New · Shared pots for flatmates
                  </span>
                  <h3 className="font-display mt-3 text-[38px] leading-[0.95] text-foreground">
                    Money, at{" "}
                    <em className="text-ember">low tide</em>.
                  </h3>
                  <p className="mt-2.5 max-w-[300px] text-[11px] leading-relaxed text-muted-foreground">
                    Budgets that breathe with you. No spreadsheets, no guilt — just a calm view of where it all goes.
                  </p>
                  <div className="mt-4 flex gap-2">
                    <span className="rounded-full bg-brand px-3.5 py-1.5 text-[10.5px] font-medium text-brand-foreground shadow-[0_8px_24px_-8px_color-mix(in_oklch,var(--brand)_80%,transparent)]">
                      Get started — free
                    </span>
                    <span className="rounded-full border bg-card px-3.5 py-1.5 text-[10.5px] text-foreground/80">See how it works</span>
                  </div>
                  <div className="mt-4 flex items-center gap-2">
                    <div className="flex -space-x-1.5">
                      {["bg-brand", "bg-brand/60", "bg-foreground/35", "bg-signal"].map((c) => (
                        <span key={c} className={cn("size-5 rounded-full border-2 border-background", c)} />
                      ))}
                    </div>
                    <div className="text-[9.5px] text-muted-foreground">
                      <span className="flex gap-0.5 text-brand">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <StarIcon key={i} className="size-2.5 fill-current" />
                        ))}
                      </span>
                      Loved by 40,000 calm savers
                    </div>
                  </div>
                </div>

                {/* app mockup */}
                <div className={cn("relative", reveal(12, "translate-y-6"))}>
                  <div className="rounded-2xl border bg-card p-4 shadow-[0_30px_60px_-30px_color-mix(in_oklch,var(--foreground)_45%,transparent)]">
                    <div className="flex items-center justify-between">
                      <span className="text-[9.5px] uppercase tracking-wider text-muted-foreground">Total balance</span>
                      <span className="rounded-full bg-signal/15 px-2 py-0.5 text-[9px] text-signal">+4.2%</span>
                    </div>
                    <div className="mt-1 text-[22px] font-semibold tabular-nums text-foreground">€4,820.40</div>
                    <div className="mt-3 flex h-16 gap-1.5">
                      {BARS.map((h, i) => (
                        <div key={i} className="flex h-full flex-1 flex-col justify-end">
                          <div
                            className={cn("rounded-t-[4px] transition-all duration-700 ease-out", i === 5 ? "bg-brand" : "bg-brand/25")}
                            style={{ height: show(13) ? `${h}%` : "6%", transitionDelay: `${i * 70}ms` }}
                          />
                        </div>
                      ))}
                    </div>
                    <div className="mt-1 flex justify-between text-[8px] text-muted-foreground">
                      {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                        <span key={i} className="flex-1 text-center">
                          {d}
                        </span>
                      ))}
                    </div>
                    <div className="mt-3 space-y-2">
                      {CATEGORIES.map((c, i) => (
                        <div key={c.name}>
                          <div className="flex justify-between text-[9.5px]">
                            <span className="text-foreground/80">{c.name}</span>
                            <span className="tabular-nums text-muted-foreground">{c.pct}%</span>
                          </div>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                            <div
                              className={cn("h-full rounded-full transition-all duration-1000 ease-out", c.color)}
                              style={{ width: show(13) ? `${c.pct}%` : "0%", transitionDelay: `${300 + i * 120}ms` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div
                    className={cn(
                      "absolute -bottom-4 -left-4 flex items-center gap-2 rounded-xl border bg-card px-3 py-2 shadow-xl transition-all duration-500",
                      show(15) ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0",
                    )}
                  >
                    <span className="grid size-6 place-items-center rounded-lg bg-brand/15 text-brand">
                      <BellRingIcon className="size-3" />
                    </span>
                    <span className="text-[9.5px] leading-tight text-foreground/80">
                      Coffee pot at 80%
                      <span className="block text-muted-foreground">Gentle nudge · just now</span>
                    </span>
                  </div>
                </div>
              </section>

              {/* press strip */}
              <div className={cn("border-y bg-surface px-6 py-4", reveal(14))}>
                <div className="flex flex-wrap items-center justify-between gap-3 font-display text-[15px] text-muted-foreground">
                  <span className="font-sans text-[9px] uppercase tracking-widest text-muted-foreground/70">As seen in</span>
                  {PRESS.map((p) => (
                    <span key={p}>{p}</span>
                  ))}
                </div>
              </div>

              {/* features */}
              <section ref={(el) => void (sectionRefs.current.features = el)} className="px-6 py-10">
                <div className={reveal(15)}>
                  <p className="font-mono text-[9.5px] uppercase tracking-widest text-brand">Why Tidepool</p>
                  <h4 className="font-display mt-1 text-[26px] leading-none text-foreground">Calm by design.</h4>
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  {FEATURES.map((f, i) => (
                    <div key={f.title} className={cn("rounded-xl border bg-card p-3.5", reveal(15.5 + i))}>
                      <span className={cn("grid size-7 place-items-center rounded-lg", f.tint)}>
                        <f.icon className="size-3.5" />
                      </span>
                      <div className="mt-3 text-[11.5px] font-medium text-foreground">{f.title}</div>
                      <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">{f.text}</p>
                    </div>
                  ))}
                </div>
              </section>

              {/* pricing */}
              <section ref={(el) => void (sectionRefs.current.pricing = el)} className={cn("px-6 pb-10", reveal(17))}>
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="font-mono text-[9.5px] uppercase tracking-widest text-brand">Pricing</p>
                    <h4 className="font-display mt-1 text-[26px] leading-none text-foreground">Simple, honest plans.</h4>
                  </div>
                  <div className="flex rounded-full border bg-muted p-0.5 text-[9.5px]">
                    <span className={cn("rounded-full px-2.5 py-1 transition-colors duration-500", !yearly ? "bg-background text-foreground shadow-sm" : "text-muted-foreground")}>Monthly</span>
                    <span className={cn("rounded-full px-2.5 py-1 transition-colors duration-500", yearly ? "bg-background text-foreground shadow-sm" : "text-muted-foreground")}>
                      Yearly <span className="text-signal">−25%</span>
                    </span>
                  </div>
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  {[
                    { name: "Free", price: "€0", yearlyPrice: "€0", items: ["3 pots", "Auto-sort"] },
                    { name: "Plus", price: "€4", yearlyPrice: "€3", items: ["Unlimited pots", "Gentle nudges", "Exports"], star: true },
                    { name: "Family", price: "€7", yearlyPrice: "€5", items: ["Everything in Plus", "Shared pots · 5 people"] },
                  ].map((plan) => (
                    <div
                      key={plan.name}
                      className={cn(
                        "relative rounded-xl border p-3.5 transition-all duration-700",
                        plan.star && yearly
                          ? "scale-[1.03] border-brand bg-brand/5 shadow-[0_0_0_4px_color-mix(in_oklch,var(--brand)_15%,transparent),0_20px_40px_-20px_color-mix(in_oklch,var(--brand)_60%,transparent)]"
                          : "bg-card",
                      )}
                    >
                      {plan.star && (
                        <span
                          className={cn(
                            "absolute -top-2 right-3 rounded-full bg-brand px-2 py-0.5 text-[8.5px] font-semibold text-brand-foreground transition-all duration-500",
                            yearly ? "opacity-100" : "translate-y-1 opacity-0",
                          )}
                        >
                          Most popular
                        </span>
                      )}
                      <div className="text-[11px] font-medium text-foreground">{plan.name}</div>
                      <div className="mt-1.5 flex items-baseline gap-1">
                        <span className="font-display text-[28px] leading-none tabular-nums text-foreground">{yearly ? plan.yearlyPrice : plan.price}</span>
                        <span className="text-[9.5px] text-muted-foreground">/mo{yearly && plan.price !== "€0" ? " · billed yearly" : ""}</span>
                      </div>
                      <ul className="mt-2.5 space-y-1">
                        {plan.items.map((it) => (
                          <li key={it} className="flex items-center gap-1.5 text-[9.5px] text-foreground/70">
                            <CheckIcon className="size-2.5 text-signal" /> {it}
                          </li>
                        ))}
                      </ul>
                      <div
                        className={cn(
                          "mt-3 rounded-full py-1 text-center text-[9.5px] font-medium transition-colors duration-500",
                          plan.star && yearly ? "bg-brand text-brand-foreground" : "bg-muted text-foreground/80",
                        )}
                      >
                        {plan.name === "Free" ? "Start free" : `Choose ${plan.name}`}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* testimonial */}
              <section ref={(el) => void (sectionRefs.current.testimonial = el)} className={cn("px-6 pb-8", reveal(18))}>
                <figure className="rounded-2xl border bg-surface p-5">
                  <blockquote className="font-display text-[20px] leading-snug text-foreground">
                    “I stopped dreading my bank app. Tidepool tells me what matters and stays quiet about the rest.”
                  </blockquote>
                  <figcaption className="mt-3 flex items-center gap-2 text-[10px] text-muted-foreground">
                    <span className="size-6 rounded-full bg-gradient-to-br from-brand to-brand/40" />
                    <span>
                      <span className="block font-medium text-foreground">Inês Duarte</span>
                      Designer, Porto
                    </span>
                  </figcaption>
                </figure>
              </section>

              {/* footer */}
              <footer className={cn("flex items-center justify-between border-t px-6 py-4 text-[9.5px] text-muted-foreground", reveal(18.5))}>
                <span className="flex items-center gap-1.5">
                  <WavesIcon className="size-3 text-brand" /> © Tidepool
                </span>
                <span className="flex gap-3">
                  <span>Privacy</span>
                  <span>Terms</span>
                  <span>Contact</span>
                </span>
              </footer>
            </div>

            <div
              className={cn(
                "absolute bottom-4 right-4 z-10 flex items-center gap-1.5 rounded-full bg-foreground px-3 py-1.5 font-mono text-[10px] text-background shadow-lg transition-all duration-500",
                show(BUILT + 0.5) && t < 26 ? "opacity-100" : "translate-y-2 opacity-0",
              )}
            >
              <span className="size-1.5 rounded-full bg-signal" /> ready in 38s
            </div>
            <div
              className={cn(
                "absolute bottom-4 right-4 z-10 flex items-center gap-1.5 rounded-full bg-foreground px-3 py-1.5 font-mono text-[10px] text-background shadow-lg transition-all duration-500",
                show(FOLLOW_DONE) && t < 40 ? "opacity-100" : "translate-y-2 opacity-0",
              )}
            >
              <span className="size-1.5 rounded-full bg-brand" /> hot-reloaded · 1 file
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
