"use client";

import { HammerIcon, LightbulbIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { IdeaGallery } from "@/components/idea-gallery";
import { PlanPanel, type PlanState } from "@/components/plan/plan-panel";
import { PromptComposer } from "@/components/prompt-composer";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useModelPreference, useModels } from "@/hooks/use-models";
import { useUser } from "@/hooks/use-user";
import { notifyError } from "@/lib/notify";
import { planTitle, streamPlan } from "@/lib/plan";
import { createProject, createProjectFromPlan, saveDraft, setPending } from "@/lib/projects";
import type { Attachment } from "@/lib/types";
import { cn } from "@/lib/utils";
import { hardNavigate } from "@/lib/workspace/isolation";

const PLACEHOLDERS = [
  "A landing page for a climbing gym with a class timetable…",
  "A habit tracker with streaks and a heatmap calendar…",
  "A portfolio for a ceramicist, warm and minimal…",
  "A SaaS pricing page with a monthly/yearly toggle…",
  "A recipe app where I can scale servings…",
];

const INPUT_ID = "brief-composer";
const MODE_KEY = "forgely:compose-mode";

type Mode = "build" | "plan";

const MODES = [
  { id: "build", label: "Build now", icon: HammerIcon, tip: "Start building straight away" },
  { id: "plan", label: "Plan first", icon: LightbulbIcon, tip: "Get a detailed design plan to review and tweak before any code is written" },
] as const;

export function LandingComposer({ variant = "hero", showIdeas = true }: { variant?: "hero" | "chat"; showIdeas?: boolean }) {
  const router = useRouter();
  const { user, profile, loading } = useUser();
  const models = useModels(Boolean(user));
  const [model, setModel] = useModelPreference(null, profile?.default_model, models?.available);
  const [prompt, setPrompt] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [mode, setModeState] = useState<Mode>("build");
  const [plan, setPlan] = useState<PlanState | null>(null);
  /** Attachments the current plan was made with (the composer may change afterwards). */
  const planAttachments = useRef<Attachment[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  /** Feedback of the revision in flight, so Retry repeats the same request. */
  const lastFeedback = useRef<string | null>(null);

  // Remember the preferred mode (read after mount to keep hydration stable).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restoring a stored preference once
    if (localStorage.getItem(MODE_KEY) === "plan") setModeState("plan");
  }, []);
  useEffect(() => () => abortRef.current?.abort(), []);

  function setMode(m: Mode) {
    setModeState(m);
    localStorage.setItem(MODE_KEY, m);
  }

  const planning = plan?.status === "streaming";

  async function runPlan(opts: { brief: string; model: string; previous?: PlanState; feedback?: string }) {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const revising = Boolean(opts.previous && opts.feedback);
    lastFeedback.current = revising ? opts.feedback! : null;
    const versions = revising ? [...opts.previous!.versions, opts.previous!.text] : [];
    setPlan({ brief: opts.brief, model: opts.model, text: "", status: "streaming", versions, action: revising ? "revise" : "draft" });
    try {
      const final = await streamPlan(
        {
          prompt: opts.brief,
          model: opts.model,
          attachments: planAttachments.current.map(({ path, mediaType, name }) => ({ path, mediaType, name })),
          revise: revising ? { plan: opts.previous!.text, feedback: opts.feedback! } : undefined,
        },
        (text) => setPlan((p) => (p && abortRef.current === ctrl ? { ...p, text } : p)),
        ctrl.signal,
      );
      if (abortRef.current === ctrl) setPlan((p) => (p ? { ...p, text: final, status: "ready" } : p));
    } catch (err) {
      if (abortRef.current !== ctrl) return;
      if (ctrl.signal.aborted) {
        // Stopped by the person: keep what was written, or go back to the last full version.
        setPlan((p) => {
          if (!p) return p;
          if (p.text.trim()) return { ...p, status: "ready" };
          const prev = p.versions.at(-1);
          return prev ? { ...p, text: prev, versions: p.versions.slice(0, -1), status: "ready" } : null;
        });
        return;
      }
      const e = notifyError(err, { title: revising ? "Couldn't revise the plan" : "Couldn't prepare the plan" });
      // A failed revision falls back to the last complete version.
      setPlan((p) => {
        if (!p) return p;
        const prev = revising ? p.versions.at(-1) : undefined;
        return prev !== undefined
          ? { ...p, text: prev, versions: p.versions.slice(0, -1), status: "error", error: e.message }
          : { ...p, text: "", status: "error", error: e.message };
      });
    } finally {
      if (abortRef.current === ctrl) abortRef.current = null;
    }
  }

  async function submit(text = prompt) {
    if (!text.trim() || submitting || planning) return;
    if (!user) {
      saveDraft({ prompt: text, model, kind: mode });
      router.push("/signup?next=/new");
      return;
    }
    if (mode === "plan") {
      planAttachments.current = attachments;
      void runPlan({ brief: text.trim(), model });
      return;
    }
    setSubmitting(true);
    try {
      const id = await createProject();
      setPending(id, { prompt: text, model, attachments });
      hardNavigate(`/project/${id}`);
    } catch (err) {
      notifyError(err, { title: "Couldn't create a project", retry: () => void submit(text) });
      setSubmitting(false);
    }
  }

  async function acceptPlan() {
    if (!plan || plan.status === "streaming" || !plan.text.trim() || submitting) return;
    setSubmitting(true);
    try {
      const { id, pending } = await createProjectFromPlan({
        brief: plan.brief,
        plan: plan.text,
        model: plan.model,
        attachments: planAttachments.current,
        title: planTitle(plan.text),
      });
      setPending(id, pending);
      hardNavigate(`/project/${id}`);
    } catch (err) {
      notifyError(err, { title: "Couldn't start the build", retry: () => void acceptPlan() });
      setSubmitting(false);
    }
  }

  const composer = (
    <PromptComposer
      variant={variant}
      value={prompt}
      onChange={setPrompt}
      onSubmit={() => submit()}
      model={model}
      onModelChange={setModel}
      available={user ? models?.available : undefined}
      customModels={models?.customModels}
      attachments={attachments}
      onAttachmentsChange={setAttachments}
      authed={Boolean(user) && !loading}
      busy={(submitting && !plan) || planning}
      onStop={planning ? () => abortRef.current?.abort() : undefined}
      autoFocus
      inputId={INPUT_ID}
      accent={mode === "plan" ? "sky" : "brand"}
      submitLabel={mode === "plan" ? (plan ? "Plan again" : "Plan it") : "Build it"}
      submitHint={mode === "plan" ? "plan" : "build"}
      placeholders={variant === "hero" && !plan ? PLACEHOLDERS : undefined}
      placeholder={mode === "plan" ? "Describe your idea — you'll get a design plan to review first…" : "What are we making today?"}
    />
  );

  return (
    <div className="w-full">
      <div className={cn("mb-2.5 flex items-center gap-3", variant === "hero" ? "justify-center sm:justify-start" : "justify-start")}>
        <div className="flex rounded-full border bg-card p-0.5 shadow-sm" role="radiogroup" aria-label="How to start">
          {MODES.map((m) => (
            <Tooltip key={m.id}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  role="radio"
                  aria-checked={mode === m.id}
                  onClick={() => setMode(m.id)}
                  disabled={planning || submitting}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] font-medium text-muted-foreground transition hover:text-foreground disabled:opacity-60",
                    mode === m.id && m.id === "build" && "bg-brand text-brand-foreground hover:text-brand-foreground",
                    mode === m.id && m.id === "plan" && "bg-sky-500 text-white hover:text-white",
                  )}
                >
                  <m.icon className="size-3.5" /> {m.label}
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-64">{m.tip}</TooltipContent>
            </Tooltip>
          ))}
        </div>
        <span className="hidden text-[12.5px] text-muted-foreground sm:inline">
          {mode === "plan" ? "Review a design plan, then build it." : "Straight to code — you can plan later in the chat."}
        </span>
      </div>

      {composer}

      {plan ? (
        <PlanPanel
          plan={plan}
          accepting={submitting}
          onAccept={acceptPlan}
          onRevise={(feedback) => void runPlan({ brief: plan.brief, model: plan.model, previous: plan, feedback })}
          onRetry={() =>
            void runPlan(
              lastFeedback.current && plan.text
                ? { brief: plan.brief, model: plan.model, previous: plan, feedback: lastFeedback.current }
                : { brief: plan.brief, model: plan.model },
            )
          }
          onStop={() => abortRef.current?.abort()}
          onDiscard={() => {
            abortRef.current?.abort();
            abortRef.current = null;
            setPlan(null);
          }}
          onEdit={(text) => setPlan((p) => (p ? { ...p, versions: [...p.versions, p.text], text, status: "ready", error: undefined } : p))}
          onUndo={() =>
            setPlan((p) => {
              const prev = p?.versions.at(-1);
              return p && prev !== undefined ? { ...p, text: prev, versions: p.versions.slice(0, -1), status: "ready", error: undefined } : p;
            })
          }
        />
      ) : (
        showIdeas && (
          <IdeaGallery
            className="mt-6"
            onPick={(idea) => {
              setPrompt(idea.prompt);
              requestAnimationFrame(() => {
                const el = document.getElementById(INPUT_ID) as HTMLTextAreaElement | null;
                el?.focus();
                el?.setSelectionRange(0, 0);
                el?.scrollTo({ top: 0 });
              });
            }}
          />
        )
      )}
    </div>
  );
}
