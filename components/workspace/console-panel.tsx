"use client";

import { AlertCircleIcon, AlertTriangleIcon, BanIcon, ChevronRightIcon, InfoIcon, WrenchIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import { useWorkbench, type ConsoleEntry } from "@/stores/workbench";

type Filter = "all" | "error" | "warn";

const time = (t: number) => new Date(t).toLocaleTimeString([], { hour12: false });

export function useConsoleCounts() {
  const logs = useWorkbench((s) => s.logs);
  return useMemo(
    () => ({
      errors: logs.filter((l) => l.level === "error").reduce((n, l) => n + l.count, 0),
      warnings: logs.filter((l) => l.level === "warn").reduce((n, l) => n + l.count, 0),
    }),
    [logs],
  );
}

export function ConsolePanel({ onFix, fixDisabled }: { onFix: (text: string) => void; fixDisabled?: boolean }) {
  const logs = useWorkbench((s) => s.logs);
  const clearLogs = useWorkbench((s) => s.clearLogs);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const counts = useConsoleCounts();

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter(
      (l) =>
        (filter === "all" || l.level === filter || l.level === "system") &&
        (!q || l.level === "system" || l.text.toLowerCase().includes(q)),
    );
  }, [logs, filter, query]);

  useEffect(() => {
    const el = ref.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [shown]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-8 shrink-0 items-center gap-1 border-b px-2">
        {(
          [
            ["all", "All", null],
            ["error", "Errors", counts.errors],
            ["warn", "Warnings", counts.warnings],
          ] as const
        ).map(([id, label, count]) => (
          <button
            key={id}
            onClick={() => setFilter(id)}
            className={cn(
              "flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] text-muted-foreground transition hover:text-foreground",
              filter === id && "bg-muted text-foreground",
            )}
          >
            {label}
            {count ? (
              <span className={cn("font-mono text-[10px]", id === "error" ? "text-destructive" : "text-amber-500")}>{count}</span>
            ) : null}
          </button>
        ))}
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter…"
          className="ml-2 h-6 w-36 rounded-full border bg-background px-2.5 font-mono text-[11px] outline-none focus:border-brand/50"
        />
        <button
          onClick={clearLogs}
          className="ml-auto flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] text-muted-foreground hover:text-foreground"
          aria-label="Clear console"
        >
          <BanIcon className="size-3" /> Clear
        </button>
      </div>
      <div
        ref={ref}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        }}
        className="min-h-0 flex-1 overflow-y-auto font-mono text-[11.5px]"
      >
        {shown.length === 0 && (
          <div className="grid h-full place-items-center text-xs text-muted-foreground">
            {logs.length ? "Nothing matches this filter." : "console.log output from your app shows up here."}
          </div>
        )}
        {shown.map((l) => (
          <Row key={l.id} entry={l} onFix={onFix} fixDisabled={fixDisabled} />
        ))}
      </div>
    </div>
  );
}

function Row({ entry, onFix, fixDisabled }: { entry: ConsoleEntry; onFix: (t: string) => void; fixDisabled?: boolean }) {
  const [open, setOpen] = useState(false);
  if (entry.level === "system") {
    return (
      <div className="flex items-center gap-2 px-3 py-1 text-[10.5px] text-muted-foreground/70">
        <span className="h-px flex-1 bg-border" />
        {entry.text} · {time(entry.time)}
        <span className="h-px flex-1 bg-border" />
      </div>
    );
  }
  const multiline = entry.text.includes("\n");
  const Icon = entry.level === "error" ? AlertCircleIcon : entry.level === "warn" ? AlertTriangleIcon : entry.level === "info" ? InfoIcon : ChevronRightIcon;
  return (
    <div
      className={cn(
        "group flex items-start gap-2 border-b border-border/50 px-3 py-1",
        entry.level === "error" && "bg-destructive/5 text-destructive",
        entry.level === "warn" && "bg-amber-500/5 text-amber-700 dark:text-amber-400",
        entry.level === "debug" && "text-muted-foreground",
      )}
    >
      <Icon className={cn("mt-0.5 size-3 shrink-0", entry.level === "log" && "text-muted-foreground/50")} />
      <button
        onClick={() => multiline && setOpen((o) => !o)}
        className={cn("min-w-0 flex-1 cursor-text select-text whitespace-pre-wrap break-words text-left", multiline && "cursor-pointer")}
      >
        {multiline && !open ? entry.text.split("\n")[0] + " …" : entry.text}
      </button>
      {entry.count > 1 && <span className="rounded-full bg-muted px-1.5 text-[10px] text-muted-foreground">×{entry.count}</span>}
      {entry.level === "error" && (
        <button
          onClick={() => onFix(entry.text)}
          disabled={fixDisabled}
          className="flex shrink-0 items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 font-sans text-[10.5px] font-medium text-white opacity-0 transition group-hover:opacity-100 disabled:hidden"
        >
          <WrenchIcon className="size-2.5" /> Fix
        </button>
      )}
      <span className="shrink-0 text-[10px] text-muted-foreground/50">{time(entry.time)}</span>
    </div>
  );
}
