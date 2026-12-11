"use client";

import { useCallback, useEffect, useState } from "react";

import { DEFAULT_MODEL, parseModelRef, PROVIDERS, type ProviderId } from "@/lib/ai/registry";

export type Availability = Partial<Record<ProviderId, "own" | "platform">>;
type ModelsData = { available: Availability; customModels: Record<string, string[]> };

let cached: Promise<ModelsData> | null = null;

function fetchModels(): Promise<ModelsData> {
  if (!cached) {
    cached = fetch("/api/models")
      .then((r) => (r.ok ? r.json() : { available: {}, customModels: {} }))
      .catch(() => ({ available: {}, customModels: {} }));
  }
  return cached;
}

export function invalidateModels() {
  cached = null;
}

export function useModels(enabled = true) {
  const [data, setData] = useState<ModelsData | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    fetchModels().then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, [enabled]);
  return data;
}

const STORAGE_KEY = "forgely:model";

/** Pick a sensible model: stored choice → profile default → first available → global default. */
export function pickModel(preferred: (string | null | undefined)[], available: Availability | undefined): string {
  for (const ref of preferred) {
    const p = ref ? parseModelRef(ref) : null;
    if (p && (!available || available[p.provider])) return ref!;
  }
  if (available) {
    for (const prov of PROVIDERS) {
      if (available[prov.id] && prov.models.length) {
        return `${prov.id}:${(prov.models.find((m) => m.recommended) ?? prov.models[0]).id}`;
      }
    }
  }
  return preferred.find(Boolean) ?? DEFAULT_MODEL;
}

export function useModelPreference(initial?: string | null, profileDefault?: string | null, available?: Availability) {
  const [model, setModelState] = useState<string>(initial ?? DEFAULT_MODEL);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (touched) return;
    const stored = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setModelState(pickModel([initial, stored, profileDefault], available));
  }, [initial, profileDefault, available, touched]);

  const setModel = useCallback((ref: string) => {
    setTouched(true);
    setModelState(ref);
    try {
      localStorage.setItem(STORAGE_KEY, ref);
    } catch {
      /* ignore */
    }
  }, []);

  return [model, setModel] as const;
}
