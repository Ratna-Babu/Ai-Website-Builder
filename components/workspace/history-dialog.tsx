"use client";

import { format, formatDistanceToNow } from "date-fns";
import { GitCompareIcon, HistoryIcon, Loader2Icon, RotateCcwIcon, SaveIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { SnapshotSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = {
  snapshots: SnapshotSummary[];
  currentId: string | null;
  onRestore: (s: SnapshotSummary) => Promise<void>;
  onSaveVersion: () => Promise<void>;
  disabled?: boolean;
  onShowDiff?: (snapshotId: string) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export function HistoryDialog({ snapshots, currentId, onRestore, onSaveVersion, disabled, onShowDiff, open: openProp, onOpenChange }: Props) {
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const setOpen = onOpenChange ?? setOpenState;
  const [busy, setBusy] = useState<string | null>(null);

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="sm" disabled={disabled} onClick={() => setOpen(true)} className="rounded-full">
            <HistoryIcon />
            <span className="hidden lg:inline">History</span>
            {snapshots.length > 0 && <span className="font-mono text-[10px] text-muted-foreground">v{snapshots.length}</span>}
          </Button>
        </TooltipTrigger>
        <TooltipContent>Version history</TooltipContent>
      </Tooltip>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="gap-0 p-0 sm:max-w-lg">
          <DialogHeader className="border-b p-5">
            <div className="label-mono">Time machine</div>
            <DialogTitle className="font-display text-3xl font-normal">Every version, kept.</DialogTitle>
            <DialogDescription>Restoring adds a new version on top. Nothing is ever overwritten.</DialogDescription>
          </DialogHeader>
          <div className="max-h-[55vh] overflow-y-auto px-5 py-4">
            {snapshots.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">No versions yet — your first build will land here.</p>}
            <ol className="relative ml-3 border-l border-dashed">
              {snapshots.map((s, i) => {
                const current = s.id === currentId;
                const manual = !s.message_id;
                return (
                  <li key={s.id} className="group relative pb-4 pl-6 last:pb-0">
                    <span
                      className={cn(
                        "absolute -left-[7px] top-1.5 size-3 rounded-full border-2 border-background",
                        current ? "bg-brand ring-4 ring-brand/20" : manual ? "bg-signal" : "bg-foreground/30",
                      )}
                    />
                    <div className={cn("flex items-start gap-3 rounded-xl border border-transparent p-2.5 transition group-hover:border-border group-hover:bg-muted/40", current && "border-brand/30 bg-brand/5")}>
                      <span className={cn("mt-0.5 font-mono text-[11px]", current ? "text-brand" : "text-muted-foreground")}>v{snapshots.length - i}</span>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-sm font-medium">{s.label}</p>
                        <p className="mt-0.5 font-mono text-[10.5px] text-muted-foreground" title={format(new Date(s.created_at), "PPpp")}>
                          {formatDistanceToNow(new Date(s.created_at), { addSuffix: true })}
                          {manual && " · manual"}
                          {current && <span className="text-brand"> · you are here</span>}
                        </p>
                      </div>
                      {onShowDiff && (
                        <Button
                          size="xs"
                          variant="ghost"
                          className="rounded-full opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100"
                          onClick={() => {
                            setOpen(false);
                            onShowDiff(s.id);
                          }}
                        >
                          <GitCompareIcon /> Changes
                        </Button>
                      )}
                      {!current && (
                        <Button
                          size="xs"
                          variant="outline"
                          className="rounded-full opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100"
                          disabled={busy !== null || disabled}
                          onClick={async () => {
                            setBusy(s.id);
                            await onRestore(s);
                            setBusy(null);
                            setOpen(false);
                          }}
                        >
                          {busy === s.id ? <Loader2Icon className="animate-spin" /> : <RotateCcwIcon />} Restore
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
          <div className="flex items-center justify-between border-t bg-surface px-5 py-3">
            <span className="label-mono">{snapshots.length} versions</span>
            <Button
              size="sm"
              className="rounded-full"
              disabled={busy !== null || disabled}
              onClick={async () => {
                setBusy("save");
                await onSaveVersion();
                setBusy(null);
              }}
            >
              {busy === "save" ? <Loader2Icon className="animate-spin" /> : <SaveIcon />} Save checkpoint
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
