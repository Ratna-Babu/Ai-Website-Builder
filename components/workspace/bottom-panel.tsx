"use client";

import { SquareTerminalIcon, TerminalIcon, XIcon } from "lucide-react";

import { ConsolePanel, useConsoleCounts } from "@/components/workspace/console-panel";
import { TerminalPanel } from "@/components/workspace/terminal-panel";
import { cn } from "@/lib/utils";
import { useWorkbench } from "@/stores/workbench";

/** Terminal (dev server output) + Console (the app's own console), side by side as tabs. */
export function BottomPanel({ onFix }: { onFix: (text: string) => void }) {
  const tab = useWorkbench((s) => s.panelTab);
  const generating = useWorkbench((s) => s.generating);
  const set = useWorkbench((s) => s.set);
  const counts = useConsoleCounts();

  return (
    <div className="flex h-full flex-col bg-muted/20">
      <div className="flex h-8 shrink-0 items-center gap-1 border-b bg-surface px-2">
        {(
          [
            { id: "terminal", label: "Terminal", icon: SquareTerminalIcon },
            { id: "console", label: "Console", icon: TerminalIcon },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => set({ panelTab: t.id })}
            className={cn(
              "flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] text-muted-foreground transition hover:text-foreground",
              tab === t.id && "bg-background text-foreground shadow-sm",
            )}
          >
            <t.icon className="size-3" /> {t.label}
            {t.id === "console" && counts.errors > 0 && (
              <span className="rounded-full bg-destructive px-1.5 font-mono text-[9.5px] text-white">{counts.errors}</span>
            )}
            {t.id === "console" && counts.errors === 0 && counts.warnings > 0 && (
              <span className="rounded-full bg-amber-500 px-1.5 font-mono text-[9.5px] text-white">{counts.warnings}</span>
            )}
          </button>
        ))}
        <button
          onClick={() => set({ showTerminal: false })}
          className="ml-auto rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Close panel"
        >
          <XIcon className="size-3.5" />
        </button>
      </div>
      <div className="relative min-h-0 flex-1">
        {/* Both stay mounted so the terminal keeps its scrollback. */}
        <div className={cn("absolute inset-0", tab !== "terminal" && "invisible")}>
          <TerminalPanel />
        </div>
        <div className={cn("absolute inset-0", tab !== "console" && "invisible")}>
          <ConsolePanel onFix={onFix} fixDisabled={generating} />
        </div>
      </div>
    </div>
  );
}
