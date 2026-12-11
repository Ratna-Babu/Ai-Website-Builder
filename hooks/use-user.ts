"use client";

import type { User } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";

import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";

type UserState = { user: User | null; profile: Profile | null; loading: boolean };

let cache: UserState | null = null;
const subscribers = new Set<(s: UserState) => void>();
let initialized = false;

async function loadProfile(user: User | null): Promise<Profile | null> {
  if (!user) return null;
  const { data } = await createClient().from("profiles").select("id, display_name, avatar_url, default_model").eq("id", user.id).maybeSingle();
  return (data as Profile | null) ?? { id: user.id, display_name: user.email ?? null, avatar_url: null, default_model: null };
}

function publish(s: UserState) {
  cache = s;
  subscribers.forEach((fn) => fn(s));
}

function init() {
  if (initialized) return;
  initialized = true;
  const supabase = createClient();
  supabase.auth.getUser().then(async ({ data }) => publish({ user: data.user, profile: await loadProfile(data.user), loading: false }));
  supabase.auth.onAuthStateChange(async (event, session) => {
    if (event === "INITIAL_SESSION") return;
    const user = session?.user ?? null;
    if (cache && cache.user?.id === user?.id && event !== "USER_UPDATED") return;
    publish({ user, profile: await loadProfile(user), loading: false });
  });
}

export function refreshProfile() {
  if (!cache?.user) return;
  loadProfile(cache.user).then((profile) => publish({ ...cache!, profile }));
}

const LOADING: UserState = { user: null, profile: null, loading: true };

function subscribe(cb: () => void) {
  init();
  const fn = () => cb();
  subscribers.add(fn);
  return () => {
    subscribers.delete(fn);
  };
}

export function useUser(): UserState {
  return useSyncExternalStore(
    subscribe,
    () => cache ?? LOADING,
    () => LOADING,
  );
}
