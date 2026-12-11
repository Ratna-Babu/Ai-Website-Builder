"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { friendlyDbError } from "@/lib/errors";
import { notifyError } from "@/lib/notify";
import { createClient } from "@/lib/supabase/client";
import { isDirty, useWorkbench } from "@/stores/workbench";

/** Backoff between automatic retries after a failed save (ms). */
const RETRY_DELAYS = [2_000, 5_000, 15_000, 30_000];
const TOAST_ID = "autosave";

/**
 * Debounced save of the working files to projects.files.
 *
 * A failed save is retried with backoff (and as soon as the browser comes
 * back online); the person sees one sticky toast with a "Retry now" button
 * until it goes through, and leaving the page warns them while changes are
 * unsaved.
 */
export function useAutosave(projectId: string, enabled: boolean) {
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attempts = useRef(0);
  const inflight = useRef<Promise<void> | null>(null);
  const saveRef = useRef<() => Promise<void>>(async () => {});

  const save = useCallback(async () => {
    const s = useWorkbench.getState();
    if (!enabled || s.generating || !isDirty(s)) return;
    if (inflight.current) return inflight.current;
    if (retryTimer.current) clearTimeout(retryTimer.current);
    retryTimer.current = null;
    const files = s.files;
    setSaving(true);
    const p = (async () => {
      try {
        const { error } = await createClient().from("projects").update({ files }).eq("id", projectId);
        if (error) throw error;
        useWorkbench.getState().markSaved(files);
        if (attempts.current > 0) toast.success("All changes saved", { id: TOAST_ID });
        attempts.current = 0;
        setFailed(false);
      } catch (err) {
        const e = friendlyDbError(err, "save your changes");
        setFailed(true);
        const delay = RETRY_DELAYS[Math.min(attempts.current, RETRY_DELAYS.length - 1)];
        attempts.current += 1;
        // Session / permission problems won't fix themselves; everything else gets retried.
        const auto = e.code !== "unauthenticated" && e.code !== "forbidden" && e.code !== "migration";
        notifyError(e, {
          id: TOAST_ID,
          title: auto ? "Changes not saved yet — retrying" : "Changes not saved",
          retry: () => void saveRef.current(),
        });
        if (auto) retryTimer.current = setTimeout(() => void saveRef.current(), delay);
      }
    })();
    inflight.current = p;
    await p;
    inflight.current = null;
    setSaving(false);
  }, [projectId, enabled]);

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (inflight.current) await inflight.current;
    await save();
  }, [save]);

  useEffect(() => {
    if (!enabled) return;
    const unsub = useWorkbench.subscribe((s, prev) => {
      if (s.files === prev.files || s.generating) return;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(save, 1200);
    });
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty(useWorkbench.getState())) {
        void save();
        e.preventDefault();
      }
    };
    const online = () => {
      if (isDirty(useWorkbench.getState())) void save();
    };
    window.addEventListener("beforeunload", beforeUnload);
    window.addEventListener("online", online);
    return () => {
      unsub();
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("online", online);
      if (timer.current) clearTimeout(timer.current);
      if (retryTimer.current) clearTimeout(retryTimer.current);
    };
  }, [enabled, save]);

  return { saving, failed, flush };
}
