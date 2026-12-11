"use client";

import { create } from "zustand";

import type { FileMap } from "@/lib/types";
import type { RuntimeStatus } from "@/lib/webcontainer/runtime";

export type Device = "desktop" | "tablet" | "mobile";

export type SelectedElement = {
  loc: string;
  tag: string;
  className: string;
  text: string | null;
  styles: Record<string, string>;
  /** Nearest tagged ancestors, closest first (from the preview bridge). */
  ancestors?: { loc: string; tag: string }[];
  hasChildren?: boolean;
};

export type LogLevel = "log" | "info" | "warn" | "error" | "debug" | "system";

export type ConsoleEntry = { id: number; level: LogLevel; text: string; time: number; count: number };

type State = {
  files: FileMap;
  savedFiles: FileMap;
  selectedPath: string | null;
  streamingPath: string | null;
  generating: boolean;
  /** The current build started from the untouched starter template (first build of a project). */
  freshBuild: boolean;
  view: "preview" | "code";
  device: Device;
  showTerminal: boolean;
  /** Which tab the bottom panel shows. */
  panelTab: "terminal" | "console";
  /** Console output captured from the preview (newest last, capped). */
  logs: ConsoleEntry[];
  status: RuntimeStatus;
  statusMessage?: string;
  previewUrl: string | null;
  previewPath: string;
  previewKey: number;
  errors: string[];
  visualEdit: boolean;
  selected: SelectedElement | null;
  /** Element attached to the next chat message ("Ask AI about this"). */
  chatElement: { loc: string; snippet: string; tag: string } | null;
};

type Actions = {
  reset: (files: FileMap) => void;
  setFile: (path: string, content: string) => void;
  appendToFile: (path: string, delta: string) => void;
  deleteFile: (path: string) => void;
  setAllFiles: (files: FileMap) => void;
  markSaved: (files?: FileMap) => void;
  select: (path: string | null) => void;
  set: (partial: Partial<State>) => void;
  pushError: (e: string) => void;
  pushLog: (level: LogLevel, text: string) => void;
  clearLogs: () => void;
  clearErrors: () => void;
};

let logSeq = 0;

export const useWorkbench = create<State & Actions>((set) => ({
  files: {},
  savedFiles: {},
  selectedPath: null,
  streamingPath: null,
  generating: false,
  freshBuild: false,
  view: "preview",
  device: "desktop",
  showTerminal: false,
  panelTab: "terminal",
  logs: [],
  status: "idle",
  previewUrl: null,
  previewPath: "/",
  previewKey: 0,
  errors: [],
  visualEdit: false,
  selected: null,
  chatElement: null,

  reset: (files) =>
    set({
      files,
      savedFiles: files,
      selectedPath: files["src/App.tsx"] !== undefined ? "src/App.tsx" : Object.keys(files)[0] ?? null,
      streamingPath: null,
      generating: false,
      errors: [],
      selected: null,
      visualEdit: false,
      chatElement: null,
      previewPath: "/",
      logs: [],
    }),
  setFile: (path, content) => set((s) => ({ files: { ...s.files, [path]: content } })),
  appendToFile: (path, delta) => set((s) => ({ files: { ...s.files, [path]: (s.files[path] ?? "") + delta } })),
  deleteFile: (path) =>
    set((s) => {
      const files = { ...s.files };
      delete files[path];
      return { files, selectedPath: s.selectedPath === path ? null : s.selectedPath };
    }),
  setAllFiles: (files) => set({ files }),
  markSaved: (files) => set((s) => ({ savedFiles: files ?? s.files })),
  select: (path) => set({ selectedPath: path }),
  set: (partial) => set(partial),
  pushError: (e) =>
    set((s) => (s.errors.includes(e) ? s : { errors: [...s.errors.slice(-4), e] })),
  clearErrors: () => set({ errors: [] }),
  pushLog: (level, text) =>
    set((s) => {
      const last = s.logs[s.logs.length - 1];
      // Collapse repeats ("×3") instead of flooding the list.
      if (last && last.level === level && last.text === text) {
        return { logs: [...s.logs.slice(0, -1), { ...last, count: last.count + 1, time: Date.now() }] };
      }
      const entry: ConsoleEntry = { id: ++logSeq, level, text: text.slice(0, 5000), time: Date.now(), count: 1 };
      return { logs: [...s.logs.slice(-499), entry] };
    }),
  clearLogs: () => set({ logs: [] }),
}));

export function isDirty(s: { files: FileMap; savedFiles: FileMap }) {
  if (s.files === s.savedFiles) return false;
  const a = Object.keys(s.files);
  const b = Object.keys(s.savedFiles);
  if (a.length !== b.length) return true;
  return a.some((k) => s.files[k] !== s.savedFiles[k]);
}
