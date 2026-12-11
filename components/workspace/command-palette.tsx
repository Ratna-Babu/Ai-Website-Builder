"use client";

import {
  BookOpenIcon,
  BugIcon,
  CodeIcon,
  DownloadIcon,
  EyeIcon,
  FileIcon,
  HistoryIcon,
  HomeIcon,
  LayoutGridIcon,
  MonitorIcon,
  MoonIcon,
  MousePointerClickIcon,
  PlusIcon,
  RocketIcon,
  ScrollTextIcon,
  RotateCwIcon,
  SaveIcon,
  SettingsIcon,
  Share2Icon,
  SmartphoneIcon,
  SunIcon,
  TabletIcon,
  TerminalSquareIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useMemo } from "react";

import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { toggleVisualEdit } from "@/components/workspace/preview-panel";
import { useWorkbench } from "@/stores/workbench";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onHistory: () => void;
  onShare: () => void;
  onSaveVersion: () => void;
  onDownload: () => void;
  onKnowledge: () => void;
  onDeploy: () => void;
  autoFix: boolean;
  onAutoFixChange: (v: boolean) => void;
};

const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
export const modKey = () => (isMac() ? "⌘" : "Ctrl ");

/** Global workspace shortcuts: ⌘K palette, ⌘J terminal, ⌘E visual edit, ⌘S save version. */
export function useWorkspaceShortcuts({ toggle, onSaveVersion }: { toggle: () => void; onSaveVersion: () => void }) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const k = e.key.toLowerCase();
      const s = useWorkbench.getState();
      if (k === "k") {
        e.preventDefault();
        toggle();
      } else if (k === "j") {
        e.preventDefault();
        s.set({ showTerminal: !s.showTerminal });
      } else if (k === "e" && e.shiftKey) {
        e.preventDefault();
        toggleVisualEdit();
      } else if (k === "s" && e.shiftKey) {
        e.preventDefault();
        onSaveVersion();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle, onSaveVersion]);
}

export function CommandPalette({
  open,
  onOpenChange,
  onHistory,
  onShare,
  onSaveVersion,
  onDownload,
  onKnowledge,
  onDeploy,
  autoFix,
  onAutoFixChange,
}: Props) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const files = useWorkbench((s) => s.files);
  const view = useWorkbench((s) => s.view);
  const showTerminal = useWorkbench((s) => s.showTerminal);
  const visualEdit = useWorkbench((s) => s.visualEdit);
  const previewUrl = useWorkbench((s) => s.previewUrl);
  const generating = useWorkbench((s) => s.generating);
  const set = useWorkbench((s) => s.set);
  const select = useWorkbench((s) => s.select);
  const mod = modKey();

  const paths = useMemo(() => Object.keys(files).sort(), [files]);

  function run(fn: () => void) {
    onOpenChange(false);
    // let the dialog close before acting (focus / other dialogs)
    setTimeout(fn, 0);
  }

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} className="sm:max-w-xl">
      <Command loop>
        <CommandInput placeholder="Type a command or search files…" />
        <CommandList className="max-h-[420px]">
          <CommandEmpty>Nothing matches.</CommandEmpty>
          <CommandGroup heading="Workspace">
            <CommandItem onSelect={() => run(() => set({ view: view === "preview" ? "code" : "preview" }))}>
              {view === "preview" ? <CodeIcon /> : <EyeIcon />} Switch to {view === "preview" ? "code" : "preview"}
            </CommandItem>
            <CommandItem disabled={!previewUrl || generating} onSelect={() => run(() => toggleVisualEdit())}>
              <MousePointerClickIcon /> {visualEdit ? "Exit visual edit" : "Visual edit mode"}
              <CommandShortcut>{mod}⇧E</CommandShortcut>
            </CommandItem>
            <CommandItem onSelect={() => run(() => set({ showTerminal: !showTerminal }))}>
              <TerminalSquareIcon /> {showTerminal ? "Hide" : "Show"} terminal
              <CommandShortcut>{mod}J</CommandShortcut>
            </CommandItem>
            <CommandItem onSelect={() => run(() => set({ showTerminal: true, panelTab: "console" }))}>
              <ScrollTextIcon /> Open console
            </CommandItem>
            <CommandItem onSelect={() => run(() => onAutoFixChange(!autoFix))}>
              <BugIcon /> {autoFix ? "Turn off" : "Turn on"} auto-fix
            </CommandItem>
            <CommandItem onSelect={() => run(() => set({ previewKey: Date.now(), view: "preview" }))}>
              <RotateCwIcon /> Reload preview
            </CommandItem>
          </CommandGroup>
          <CommandGroup heading="Viewport">
            <CommandItem onSelect={() => run(() => set({ device: "desktop", view: "preview" }))}>
              <MonitorIcon /> Desktop
            </CommandItem>
            <CommandItem onSelect={() => run(() => set({ device: "tablet", view: "preview" }))}>
              <TabletIcon /> Tablet
            </CommandItem>
            <CommandItem onSelect={() => run(() => set({ device: "mobile", view: "preview" }))}>
              <SmartphoneIcon /> Mobile
            </CommandItem>
          </CommandGroup>
          <CommandGroup heading="Project">
            <CommandItem disabled={generating} onSelect={() => run(onSaveVersion)}>
              <SaveIcon /> Save checkpoint
              <CommandShortcut>{mod}⇧S</CommandShortcut>
            </CommandItem>
            <CommandItem onSelect={() => run(onKnowledge)}>
              <BookOpenIcon /> Project knowledge
            </CommandItem>
            <CommandItem disabled={generating} onSelect={() => run(onDeploy)}>
              <RocketIcon /> Publish to the web
            </CommandItem>
            <CommandItem onSelect={() => run(onHistory)}>
              <HistoryIcon /> Version history
            </CommandItem>
            <CommandItem onSelect={() => run(onShare)}>
              <Share2Icon /> Share…
            </CommandItem>
            <CommandItem onSelect={() => run(onDownload)}>
              <DownloadIcon /> Download as zip
            </CommandItem>
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Files">
            {paths.map((p) => (
              <CommandItem
                key={p}
                value={`file ${p}`}
                onSelect={() =>
                  run(() => {
                    select(p);
                    set({ view: "code" });
                  })
                }
              >
                <FileIcon />
                <span className="font-mono text-xs">{p}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Go to">
            <CommandItem onSelect={() => run(() => router.push("/dashboard"))}>
              <HomeIcon /> Home
            </CommandItem>
            <CommandItem onSelect={() => run(() => router.push("/projects"))}>
              <LayoutGridIcon /> All projects
            </CommandItem>
            <CommandItem onSelect={() => run(() => router.push("/new"))}>
              <PlusIcon /> New project
            </CommandItem>
            <CommandItem onSelect={() => run(() => router.push("/settings"))}>
              <SettingsIcon /> Settings
            </CommandItem>
            <CommandItem onSelect={() => run(() => setTheme(resolvedTheme === "dark" ? "light" : "dark"))}>
              {resolvedTheme === "dark" ? <SunIcon /> : <MoonIcon />} {resolvedTheme === "dark" ? "Light" : "Dark"} theme
            </CommandItem>
          </CommandGroup>
        </CommandList>
        <div className="flex items-center gap-3 border-t px-3 py-2 font-mono text-[10px] text-muted-foreground">
          <span>↑↓ navigate</span>
          <span>↵ run</span>
          <span>esc close</span>
          <span className="ml-auto text-brand">forgely</span>
        </div>
      </Command>
    </CommandDialog>
  );
}
