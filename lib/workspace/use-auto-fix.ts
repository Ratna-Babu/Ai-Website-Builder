"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import type { DoneInfo, SendOptions } from "@/lib/workspace/use-generate";
import { useWorkbench } from "@/stores/workbench";

const STORAGE_KEY = "forgely:autofix";
export const MAX_AUTO_FIX_ATTEMPTS = 2;
/** How long the preview must stay up after a build before we judge it. */
const SETTLE_MS = 3000;
const GIVE_UP_MS = 45_000;

function readPref() {
  if (typeof window === "undefined") return true;
  return localStorage.getItem(STORAGE_KEY) !== "off";
}

/**
 * After a build that changed files, watch the preview. If it settles with an
 * error, send it back to the model as a fix — at most twice per user request,
 * so a model that can't fix it never loops on the user's API key.
 */
export function useAutoFix({ send, model }: { send: (o: SendOptions) => void; model: string }) {
  const [enabled, setEnabledState] = useState(readPref);
  const attempts = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const latest = useRef({ send, model, enabled });

  useEffect(() => {
    latest.current = { send, model, enabled };
  }, [send, model, enabled]);

  const cancel = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  }, []);

  useEffect(() => cancel, [cancel]);

  const setEnabled = useCallback(
    (v: boolean) => {
      localStorage.setItem(STORAGE_KEY, v ? "on" : "off");
      setEnabledState(v);
      if (!v) cancel();
    },
    [cancel],
  );

  const watch = useCallback(() => {
    cancel();
    const started = Date.now();
    let readySince = 0;
    timer.current = setInterval(() => {
      const s = useWorkbench.getState();
      if (s.generating || !latest.current.enabled) return cancel();
      readySince = s.status === "ready" ? readySince || Date.now() : 0;
      const settled = readySince > 0 && Date.now() - readySince >= SETTLE_MS;
      if (!settled && Date.now() - started < GIVE_UP_MS) return;
      cancel();
      if (!settled || s.errors.length === 0 || attempts.current >= MAX_AUTO_FIX_ATTEMPTS) return;

      attempts.current += 1;
      const errors = s.errors.join("\n\n---\n\n");
      s.clearErrors();
      toast(`Auto-fixing a preview error (${attempts.current}/${MAX_AUTO_FIX_ATTEMPTS})`, { duration: 3000 });
      latest.current.send({ prompt: errors, model: latest.current.model, kind: "fix" });
    }, 500);
  }, [cancel]);

  /** Call from useGenerate's onDone. */
  const onBuildDone = useCallback(
    (info: DoneInfo) => {
      // A new request from the user resets the budget; fixes spend it.
      if (info.kind !== "fix") attempts.current = 0;
      if (!latest.current.enabled || !info.changed || info.kind === "plan" || info.status !== "complete") return;
      watch();
    },
    [watch],
  );

  return { enabled, setEnabled, onBuildDone };
}
