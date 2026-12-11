"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { toast } from "sonner";

import { migrationHint } from "@/lib/db-errors";
import { createClient } from "@/lib/supabase/client";
import type { ProjectSummary } from "@/lib/types";
import { friendlyDbError } from "@/lib/errors";
import { notifyError } from "@/lib/notify";

/**
 * The signed-in user's projects, shared by the sidebar, Home and Projects pages
 * so they load once and stay in sync after rename/duplicate/delete.
 */
type State = { projects: ProjectSummary[] | null };

let state: State = { projects: null };
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function emit(next: State) {
  state = next;
  listeners.forEach((l) => l());
}

async function fetchProjects() {
  const columns = "id, title, description, thumbnail_url, visibility, updated_at, created_at";
  const supabase = createClient();
  const first = await supabase.from("projects").select(`${columns}, deploy_url`).order("updated_at", { ascending: false });
  let data: unknown[] | null = first.data;
  let error = first.error;
  if (error && migrationHint(error)) {
    // Older schema: still show the projects, and say how to enable the new features.
    toast.info(migrationHint(error), { id: "migration" });
    const retry = await supabase.from("projects").select(columns).order("updated_at", { ascending: false });
    data = retry.data;
    error = retry.error;
  }
  if (error) notifyError(friendlyDbError(error, "load your projects"), { id: "projects-load", retry: () => void reloadProjects() });
  // On failure keep whatever was already shown rather than flashing an empty library.
  emit({ projects: (data as ProjectSummary[] | null) ?? state.projects ?? [] });
}

export function reloadProjects() {
  return (inflight ??= fetchProjects().finally(() => {
    inflight = null;
  }));
}

/** Forget the cache (e.g. on sign-out). */
export function resetProjects() {
  emit({ projects: null });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const getSnapshot = () => state;
// Hydration must match the server HTML, which never has projects. Parts of the page
// hydrate at different times, so the live state can't be used here.
const SERVER_STATE: State = { projects: null };
const getServerSnapshot = () => SERVER_STATE;

export function useProjects() {
  const s = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  useEffect(() => {
    // Refresh on every mount of a consumer: cheap, and picks up edits made in a project tab.
    reloadProjects();
  }, []);
  const reload = useCallback(() => reloadProjects(), []);
  return { projects: s.projects, reload };
}
