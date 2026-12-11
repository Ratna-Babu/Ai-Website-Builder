"use client";

import { FileMinus2Icon, FilePenIcon, FilePlus2Icon, Loader2Icon, RotateCcwIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { createClient } from "@/lib/supabase/client";
import { TEMPLATE_FILES } from "@/lib/template/files";
import type { FileMap, SnapshotSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { diffFileMaps, type FileDiff } from "@/lib/workspace/diff";

const ICONS = { added: FilePlus2Icon, deleted: FileMinus2Icon, modified: FilePenIcon };

type Props = {
  snapshotId: string | null;
  snapshots: SnapshotSummary[];
  currentId: string | null;
  onOpenChange: (open: boolean) => void;
  onRestore: (s: SnapshotSummary) => void;
};

export function DiffDialog({ snapshotId, snapshots, currentId, onOpenChange, onRestore }: Props) {
  const index = snapshots.findIndex((s) => s.id === snapshotId);
  const snap = index >= 0 ? snapshots[index] : null;
  const prev = index >= 0 ? (snapshots[index + 1] ?? null) : null;
  const version = index >= 0 ? snapshots.length - index : 0;

  const [state, setState] = useState<{ key: string; diffs: FileDiff[] } | { key: string; error: string } | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const key = `${snap?.id}:${prev?.id}`;

  useEffect(() => {
    if (!snap) return;
    let alive = true;
    const ids = [snap.id, prev?.id].filter(Boolean) as string[];
    createClient()
      .from("snapshots")
      .select("id, files")
      .in("id", ids)
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) return setState({ key, error: error.message });
        const byId = Object.fromEntries((data ?? []).map((r) => [r.id, r.files as FileMap]));
        const diffs = diffFileMaps(prev ? (byId[prev.id] ?? {}) : TEMPLATE_FILES, byId[snap.id] ?? {});
        setState({ key, diffs });
        setActive(diffs[0]?.path ?? null);
      });
    return () => {
      alive = false;
    };
  }, [snap, prev, key]);

  const loaded = state && state.key === key ? state : null;
  const diffs = loaded && "diffs" in loaded ? loaded.diffs : null;
  const current = useMemo(() => diffs?.find((d) => d.path === active) ?? null, [diffs, active]);
  const totals = useMemo(
    () => (diffs ?? []).reduce((t, d) => ({ add: t.add + d.additions, del: t.del + d.deletions }), { add: 0, del: 0 }),
    [diffs],
  );

  return (
    <Dialog open={!!snapshotId} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[min(820px,88vh)] flex-col gap-0 p-0 sm:max-w-6xl">
        <DialogHeader className="flex-row items-end gap-4 border-b p-5 pr-12">
          <div className="min-w-0 flex-1">
            <div className="label-mono">
              v{version} {prev ? `vs v${version - 1}` : "vs starter template"}
            </div>
            <DialogTitle className="font-display truncate text-3xl font-normal">{snap?.label ?? "Changes"}</DialogTitle>
            <DialogDescription className="font-mono text-xs">
              {diffs ? (
                <>
                  {diffs.length} file{diffs.length === 1 ? "" : "s"} · <span className="text-signal">+{totals.add}</span>{" "}
                  <span className="text-destructive">−{totals.del}</span>
                </>
              ) : (
                "Loading…"
              )}
            </DialogDescription>
          </div>
          {snap && snap.id !== currentId && (
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              onClick={() => {
                onRestore(snap);
                onOpenChange(false);
              }}
            >
              <RotateCcwIcon /> Restore v{version}
            </Button>
          )}
        </DialogHeader>

        <div className="flex min-h-0 flex-1">
          <aside className="w-64 shrink-0 overflow-y-auto border-r bg-surface p-2">
            {!loaded && (
              <div className="grid h-32 place-items-center">
                <Loader2Icon className="size-4 animate-spin text-muted-foreground" />
              </div>
            )}
            {loaded && "error" in loaded && <p className="p-3 text-sm text-destructive">{loaded.error}</p>}
            {diffs?.length === 0 && <p className="p-3 text-sm text-muted-foreground">No file changes in this version.</p>}
            {diffs?.map((d) => {
              const Icon = ICONS[d.status];
              return (
                <button
                  key={d.path}
                  onClick={() => setActive(d.path)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left font-mono text-[11.5px] text-muted-foreground transition hover:bg-muted hover:text-foreground",
                    active === d.path && "bg-background text-foreground shadow-sm",
                  )}
                >
                  <Icon
                    className={cn(
                      "size-3.5 shrink-0",
                      d.status === "added" && "text-signal",
                      d.status === "deleted" && "text-destructive",
                      d.status === "modified" && "text-brand",
                    )}
                  />
                  <span className="min-w-0 flex-1 truncate" title={d.path}>
                    {d.path}
                  </span>
                  <span className="shrink-0 text-[10px]">
                    {d.additions > 0 && <span className="text-signal">+{d.additions}</span>}{" "}
                    {d.deletions > 0 && <span className="text-destructive">−{d.deletions}</span>}
                  </span>
                </button>
              );
            })}
          </aside>

          <div className="min-w-0 flex-1 overflow-auto bg-background">
            {current ? <Hunks diff={current} /> : loaded && <div className="grid h-full place-items-center text-sm text-muted-foreground">Select a file</div>}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Hunks({ diff }: { diff: FileDiff }) {
  return (
    <div className="min-w-max font-mono text-[12px] leading-[1.6]">
      <div className="sticky top-0 z-10 flex items-center gap-2 border-b bg-surface/95 px-4 py-2 text-[11.5px] backdrop-blur">
        <span className="text-foreground">{diff.path}</span>
        <span className="label-mono">{diff.status}</span>
      </div>
      {diff.hunks.map((h, i) => {
        let oldLine = h.oldStart;
        let newLine = h.newStart;
        return (
          <div key={i} className="border-b border-dashed last:border-0">
            <div className="bg-muted/50 px-4 py-1 text-[11px] text-muted-foreground">
              @@ −{h.oldStart},{h.oldLines} +{h.newStart},{h.newLines} @@
            </div>
            {h.lines.map((line, j) => {
              const sign = line[0];
              if (sign === "\\") return null; // "\ No newline at end of file"
              const text = line.slice(1);
              const o = sign === "+" ? "" : oldLine++;
              const n = sign === "-" ? "" : newLine++;
              return (
                <div
                  key={j}
                  className={cn(
                    "flex",
                    sign === "+" && "bg-signal/10",
                    sign === "-" && "bg-destructive/10",
                  )}
                >
                  <span className="w-12 shrink-0 select-none pr-2 text-right text-muted-foreground/50">{o}</span>
                  <span className="w-12 shrink-0 select-none pr-2 text-right text-muted-foreground/50">{n}</span>
                  <span
                    className={cn(
                      "w-5 shrink-0 select-none text-center",
                      sign === "+" && "text-signal",
                      sign === "-" && "text-destructive",
                    )}
                  >
                    {sign === " " ? "" : sign === "-" ? "−" : sign}
                  </span>
                  <span className="whitespace-pre pr-6">{text}</span>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
