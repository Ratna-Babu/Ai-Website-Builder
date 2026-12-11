"use client";

import { BookOpenIcon, CodeIcon, CommandIcon, DatabaseIcon, EyeIcon, MessageSquareIcon, SearchIcon, TerminalSquareIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { LogoMark } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { UserMenu } from "@/components/user-menu";
import { BottomPanel } from "@/components/workspace/bottom-panel";
import { ChatPanel } from "@/components/workspace/chat-panel";
import { CodePanel } from "@/components/workspace/code-panel";
import { CommandPalette, modKey, useWorkspaceShortcuts } from "@/components/workspace/command-palette";
import { DeployButton, DeployDialog } from "@/components/workspace/deploy-dialog";
import { DiffDialog } from "@/components/workspace/diff-dialog";
import { HistoryDialog } from "@/components/workspace/history-dialog";
import { KnowledgeDialog } from "@/components/workspace/knowledge-dialog";
import { PreviewPanel } from "@/components/workspace/preview-panel";
import { ShareDialog } from "@/components/workspace/share-dialog";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useModelPreference, useModels } from "@/hooks/use-models";
import { useUser } from "@/hooks/use-user";
import { migrationHint } from "@/lib/db-errors";
import { signedUrls, takePending } from "@/lib/projects";
import { createClient } from "@/lib/supabase/client";
import { withManagedFiles } from "@/lib/template/files";
import type { FileMap, MessageRow, Project, SnapshotSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { downloadZip } from "@/lib/workspace/export";
import { ensureIsolated } from "@/lib/workspace/isolation";
import { captureThumbnail } from "@/lib/workspace/capture";
import { useAutosave } from "@/lib/workspace/use-autosave";
import { useAutoFix } from "@/lib/workspace/use-auto-fix";
import { useGenerate, type ChatMessage, type DoneInfo } from "@/lib/workspace/use-generate";
import { runtime } from "@/lib/webcontainer/runtime";
import { useWorkbench } from "@/stores/workbench";
import { friendlyDbError } from "@/lib/errors";
import { notifyError } from "@/lib/notify";

type ProjectState = Pick<
  Project,
  | "id"
  | "title"
  | "description"
  | "model"
  | "visibility"
  | "share_slug"
  | "current_snapshot_id"
  | "owner_id"
  | "instructions"
  | "listed"
  | "deploy_url"
  | "deployed_at"
>;

export function Workspace() {
  const { id } = useParams<{ id: string }>();
  const { user, profile } = useUser();
  const models = useModels();
  const [project, setProject] = useState<ProjectState | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [snapshots, setSnapshots] = useState<SnapshotSummary[]>([]);
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});
  const [model, setModel] = useModelPreference(project?.model, profile?.default_model, models?.available);
  const [mobileTab, setMobileTab] = useState<"chat" | "preview">("chat");
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const pendingStarted = useRef(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [knowledgeOpen, setKnowledgeOpen] = useState(false);
  const [deployOpen, setDeployOpen] = useState(false);
  const [diffId, setDiffId] = useState<string | null>(null);

  const view = useWorkbench((s) => s.view);
  const showTerminal = useWorkbench((s) => s.showTerminal);
  const status = useWorkbench((s) => s.status);
  const setWb = useWorkbench((s) => s.set);

  // ── Load project ────────────────────────────────────────────────────
  useEffect(() => {
    // Arrived via a client-side navigation? Reload once so COOP/COEP apply and the preview can boot.
    if (!ensureIsolated()) return;
    let alive = true;
    const supabase = createClient();
    (async () => {
      const [{ data: p, error: pErr }, { data: msgs }, { data: snaps }] = await Promise.all([
        supabase
          .from("projects")
          .select("id, owner_id, title, description, files, model, visibility, share_slug, current_snapshot_id, instructions, listed, deploy_url, deployed_at")
          .eq("id", id)
          .maybeSingle(),
        supabase.from("messages").select("id, role, content, attachments, model, status, kind, usage, created_at").eq("project_id", id).order("created_at"),
        supabase.from("snapshots").select("id, label, message_id, created_at").eq("project_id", id).order("created_at", { ascending: false }),
      ]);
      if (!alive) return;
      const hint = migrationHint(pErr);
      if (hint) return setLoadError(hint);
      if (!p) {
        setNotFound(true);
        return;
      }
      const files = withManagedFiles((p.files as FileMap) ?? {});
      useWorkbench.getState().reset(files);
      setProject(p as ProjectState);
      setMessages(((msgs as MessageRow[]) ?? []).map((m) => ({ ...m, attachments: m.attachments ?? [] })));
      setSnapshots((snaps as SnapshotSummary[]) ?? []);
      runtime.load(id, files);

      const paths = ((msgs as MessageRow[]) ?? []).flatMap((m) => (m.attachments ?? []).map((a) => a.path));
      if (paths.length) signedUrls(paths).then((u) => alive && setImageUrls(u));
    })();
    return () => {
      alive = false;
    };
  }, [id]);

  // ── Runtime → store ────────────────────────────────────────────────
  useEffect(() => {
    const s = runtime.lastStatus;
    setWb({ status: s.status, statusMessage: s.message, previewUrl: runtime.previewUrl });
    const offs = [
      runtime.status.on((st) => setWb({ status: st.status, statusMessage: st.message })),
      runtime.serverReady.on((url) => setWb({ previewUrl: url })),
      runtime.previewError.on((err) => {
        if (!useWorkbench.getState().generating && err.trim()) useWorkbench.getState().pushError(err.trim());
      }),
    ];
    return () => offs.forEach((off) => off());
  }, [setWb]);

  const { saving, failed: saveFailed, flush } = useAutosave(id, Boolean(project));

  // ── Thumbnails ─────────────────────────────────────────────────────
  const captureTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onCapture = useCallback(
    async (dataUrl: string) => {
      if (!user) return;
      try {
        const blob = await (await fetch(dataUrl)).blob();
        const path = `${user.id}/${id}.jpg`;
        const supabase = createClient();
        const { error } = await supabase.storage.from("thumbnails").upload(path, blob, { upsert: true, contentType: "image/jpeg" });
        if (error) throw error;
        const { data } = supabase.storage.from("thumbnails").getPublicUrl(path);
        await supabase.from("projects").update({ thumbnail_url: `${data.publicUrl}?v=${Date.now()}` }).eq("id", id);
      } catch (err) {
        console.warn("thumbnail upload failed", err);
      }
    },
    [user, id],
  );

  /** Re-shoot the thumbnail once the dev server has picked up the latest files. */
  const requestCapture = useCallback(
    (delay = 2500) => {
      if (captureTimer.current) clearTimeout(captureTimer.current);
      captureTimer.current = setTimeout(() => {
        const { previewUrl, status } = useWorkbench.getState();
        if (!previewUrl || status !== "ready") return;
        captureThumbnail(previewUrl)
          .then(onCapture)
          .catch((err) => console.warn("thumbnail capture failed", err));
      }, delay);
    },
    [onCapture],
  );
  useEffect(() => () => {
    if (captureTimer.current) clearTimeout(captureTimer.current);
  }, []);


  // ── Generation ─────────────────────────────────────────────────────
  const onSnapshot = useCallback((s: SnapshotSummary) => {
    setSnapshots((list) => [s, ...list]);
    setProject((p) => (p ? { ...p, current_snapshot_id: s.id } : p));
  }, []);
  const onTitle = useCallback((title: string) => setProject((p) => (p ? { ...p, title } : p)), []);
  // Auto-fix needs `send`, which needs `onDone` — bridge the cycle with a ref.
  const buildDoneRef = useRef<(info: DoneInfo) => void>(() => {});
  /**
   * After a build, reload the preview once the dev server has the new files,
   * so it never shows a stale page or a half-applied hot update. Also ends the
   * first-build "Generating your app" overlay.
   */
  const refreshWait = useRef<(() => void) | null>(null);
  const refreshPreviewWhenReady = useCallback(() => {
    refreshWait.current?.();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const fire = () => {
      cleanup();
      // Give the queued container writes and Vite's file watcher a moment to settle.
      timer = setTimeout(() => setWb({ previewKey: Date.now(), freshBuild: false }), 900);
    };
    const check = (s: ReturnType<typeof useWorkbench.getState>) => {
      if (s.status === "ready" && s.previewUrl) fire();
      else if (s.status === "error" || s.status === "unsupported") {
        cleanup();
        setWb({ freshBuild: false });
      }
    };
    const unsub = useWorkbench.subscribe(check);
    // Never leave the overlay up forever (e.g. a very slow install).
    const giveUp = setTimeout(() => {
      cleanup();
      setWb({ freshBuild: false });
    }, 180_000);
    function cleanup() {
      unsub();
      clearTimeout(giveUp);
      refreshWait.current = () => timer && clearTimeout(timer);
    }
    refreshWait.current = () => {
      unsub();
      clearTimeout(giveUp);
      if (timer) clearTimeout(timer);
    };
    check(useWorkbench.getState());
  }, [setWb]);
  useEffect(() => () => refreshWait.current?.(), []);

  const onDone = useCallback(
    (info: DoneInfo) => {
      if (info.changed && info.kind !== "plan") {
        refreshPreviewWhenReady();
        requestCapture();
      } else setWb({ freshBuild: false });
      buildDoneRef.current(info);
    },
    [requestCapture, refreshPreviewWhenReady, setWb],
  );

  const { send, stop, generating } = useGenerate({ projectId: id, setMessages, flushSave: flush, onSnapshot, onTitle, onDone });

  // Refresh the thumbnail once per visit, so older (or missing) shots catch up.
  const capturedOnOpen = useRef(false);
  const hasBuilt = messages.some((m) => m.role === "assistant");
  useEffect(() => {
    if (status !== "ready" || capturedOnOpen.current || !hasBuilt || generating) return;
    capturedOnOpen.current = true;
    requestCapture(4000);
  }, [status, hasBuilt, generating, requestCapture]);
  const autoFix = useAutoFix({ send, model });
  useEffect(() => {
    buildDoneRef.current = autoFix.onBuildDone;
  }, [autoFix.onBuildDone]);

  const fixError = useCallback((text: string) => send({ prompt: text, model, kind: "fix" }), [send, model]);

  // Auto-send the prompt typed on the landing page / dashboard.
  useEffect(() => {
    if (!project || pendingStarted.current) return;
    pendingStarted.current = true;
    const pending = takePending(project.id);
    if (pending) {
      setModel(pending.model);
      if (pending.attachments.length) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time handoff from the landing page
        setImageUrls((u) => ({ ...u, ...Object.fromEntries(pending.attachments.filter((a) => a.url).map((a) => [a.path, a.url!])) }));
      }
      send({ prompt: pending.prompt, model: pending.model, attachments: pending.attachments, kind: pending.kind ?? "build" });
    }
  }, [project, send, setModel]);

  // ── Versions ───────────────────────────────────────────────────────
  const restore = useCallback(
    async (s: SnapshotSummary) => {
      const supabase = createClient();
      try {
        const { data, error } = await supabase.from("snapshots").select("files").eq("id", s.id).single();
        if (error) throw error;
        const files = withManagedFiles(data.files as FileMap);
        const { data: snap, error: e2 } = await supabase
          .from("snapshots")
          .insert({ project_id: id, label: `Restored: ${s.label}`.slice(0, 120), files })
          .select("id, label, message_id, created_at")
          .single();
        if (e2) throw e2;
        await supabase.from("projects").update({ files, current_snapshot_id: snap.id }).eq("id", id);
        const store = useWorkbench.getState();
        store.setAllFiles(files);
        store.markSaved(files);
        await runtime.syncAll(files);
        onSnapshot(snap as SnapshotSummary);
        toast.success(`Restored “${s.label}”`);
        requestCapture(3000);
      } catch (err) {
        notifyError(friendlyDbError(err, "restore this version"));
      }
    },
    [id, onSnapshot, requestCapture],
  );

  const saveVersion = useCallback(async () => {
    await flush();
    const files = useWorkbench.getState().files;
    const { data, error } = await createClient()
      .from("snapshots")
      .insert({ project_id: id, label: `Manual save — ${new Date().toLocaleString()}`, files })
      .select("id, label, message_id, created_at")
      .single();
    if (error) return void notifyError(friendlyDbError(error, "save a version"));
    await createClient().from("projects").update({ current_snapshot_id: data.id }).eq("id", id);
    onSnapshot(data as SnapshotSummary);
    toast.success("Version saved");
  }, [flush, id, onSnapshot]);

  const togglePalette = useCallback(() => setPaletteOpen((o) => !o), []);
  const shortcutSave = useCallback(() => {
    if (!useWorkbench.getState().generating) void saveVersion();
  }, [saveVersion]);
  useWorkspaceShortcuts({ toggle: togglePalette, onSaveVersion: shortcutSave });

  async function renameProject(title: string) {
    const t = title.trim() || "Untitled project";
    setProject((p) => (p ? { ...p, title: t } : p));
    const { error } = await createClient().from("projects").update({ title: t }).eq("id", id);
    if (error) notifyError(friendlyDbError(error, "rename the project"));
  }

  const currentSnapshotId = project?.current_snapshot_id ?? null;
  const customModels = models?.customModels;
  const available = models?.available;

  const chat = useMemo(
    () => (
      <ChatPanel
        projectId={id}
        messages={messages}
        imageUrls={imageUrls}
        generating={generating}
        send={send}
        stop={stop}
        model={model}
        setModel={setModel}
        available={available}
        customModels={customModels}
        snapshots={snapshots}
        currentSnapshotId={currentSnapshotId}
        onRestore={restore}
        onShowDiff={setDiffId}
        autoFix={autoFix.enabled}
        onAutoFixChange={autoFix.setEnabled}
      />
    ),
    [
      id,
      messages,
      imageUrls,
      generating,
      send,
      stop,
      model,
      setModel,
      available,
      customModels,
      snapshots,
      currentSnapshotId,
      restore,
      autoFix.enabled,
      autoFix.setEnabled,
    ],
  );

  if (loadError) {
    return (
      <div className="grid min-h-screen place-items-center px-6 text-center">
        <div className="max-w-md">
          <DatabaseIcon className="mx-auto size-8 text-brand" />
          <p className="font-display mt-3 text-4xl">
            One quick <em className="text-ember">migration</em>.
          </p>
          <p className="mt-2 text-sm text-muted-foreground">{loadError}</p>
          <Button className="mt-6 rounded-full" onClick={() => window.location.reload()}>
            I ran it — reload
          </Button>
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="grid min-h-screen place-items-center text-center">
        <div>
          <div className="label-mono">404 · project</div>
          <p className="font-display mt-2 text-4xl">Nothing on this <em className="text-ember">bench</em>.</p>
          <p className="mt-1 text-sm text-muted-foreground">It may have been deleted, or you don&apos;t have access.</p>
          <Button className="mt-6 rounded-full" asChild>
            <Link href="/dashboard">Back to the studio</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="bg-dots grid min-h-screen place-items-center">
        <div className="flex flex-col items-center gap-3">
          <LogoMark className="size-10 animate-pulse" />
          <span className="label-mono shimmer-text">Opening the bench</span>
        </div>
      </div>
    );
  }

  const workbench = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-10 shrink-0 items-end gap-1 border-b bg-surface px-2">
        {(["preview", "code"] as const).map((v) => (
          <button
            key={v}
            onClick={() => setWb({ view: v })}
            className={cn(
              "relative -mb-px flex items-center gap-1.5 rounded-t-lg border border-transparent px-3 py-1.5 text-xs font-medium capitalize text-muted-foreground transition hover:text-foreground",
              view === v && "border-border border-b-background bg-background text-foreground",
            )}
          >
            {v === "preview" ? <EyeIcon className="size-3.5" /> : <CodeIcon className="size-3.5" />} {v}
            {view === v && <span className="absolute inset-x-3 -top-px h-0.5 rounded-full bg-brand" />}
          </button>
        ))}
        <div className="mb-1.5 ml-auto flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={showTerminal ? "secondary" : "ghost"}
                size="xs"
                className="rounded-full"
                onClick={() => setWb({ showTerminal: !showTerminal })}
                aria-label="Toggle terminal and console"
              >
                <TerminalSquareIcon /> <span className="hidden lg:inline">Terminal</span>
                <ConsoleErrorDot />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{modKey()}J</TooltipContent>
          </Tooltip>
        </div>
      </div>
      <ResizablePanelGroup orientation="vertical" className="min-h-0 flex-1">
        <ResizablePanel defaultSize="72" minSize="30">
          <div className="relative h-full">
            <div className={cn("absolute inset-0", view !== "preview" && "invisible")}>
              <PreviewPanel />
            </div>
            <div className={cn("absolute inset-0", view !== "code" && "invisible")}>
              <CodePanel />
            </div>
          </div>
        </ResizablePanel>
        {showTerminal && (
          <>
            <ResizableHandle />
            <ResizablePanel defaultSize="28" minSize="10">
              <BottomPanel onFix={fixError} />
            </ResizablePanel>
          </>
        )}
      </ResizablePanelGroup>
    </div>
  );

  const download = () => downloadZip(project.title, useWorkbench.getState().files);

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <header className="relative flex h-13 shrink-0 items-center gap-2 border-b px-3">
        <Tooltip>
          <TooltipTrigger asChild>
            <Link href="/dashboard" className="shrink-0 rounded-lg p-0.5 transition hover:scale-105">
              <LogoMark className="size-7" />
            </Link>
          </TooltipTrigger>
          <TooltipContent>Back to the studio</TooltipContent>
        </Tooltip>
        <span className="hidden text-muted-foreground/40 sm:inline">/</span>
        <TitleInput value={project.title} onSave={renameProject} />
        <StatusChip status={status} generating={generating} saving={saving} saveFailed={saveFailed} />

        <button
          onClick={() => setPaletteOpen(true)}
          className="absolute left-1/2 hidden w-[min(340px,28vw)] -translate-x-1/2 items-center gap-2 rounded-full border bg-surface px-3 py-1.5 text-xs text-muted-foreground transition hover:border-brand/40 hover:text-foreground lg:flex"
        >
          <SearchIcon className="size-3.5" />
          Search files, run commands…
          <kbd className="ml-auto flex items-center gap-0.5 rounded-md border bg-background px-1.5 py-0.5 font-mono text-[10px]">
            {modKey().trim() === "⌘" ? <CommandIcon className="size-2.5" /> : "Ctrl"}K
          </kbd>
        </button>

        <div className="ml-auto flex items-center gap-1">
          {!isDesktop && (
            <Button variant="ghost" size="sm" className="rounded-full" onClick={() => setMobileTab((t) => (t === "chat" ? "preview" : "chat"))}>
              {mobileTab === "chat" ? <EyeIcon /> : <MessageSquareIcon />}
              {mobileTab === "chat" ? "Preview" : "Chat"}
            </Button>
          )}
          <Button variant="ghost" size="icon-sm" className="rounded-full lg:hidden" onClick={() => setPaletteOpen(true)} aria-label="Commands">
            <CommandIcon />
          </Button>
          <HistoryDialog
            snapshots={snapshots}
            currentId={project.current_snapshot_id}
            onRestore={restore}
            onSaveVersion={saveVersion}
            disabled={generating}
            onShowDiff={setDiffId}
            open={historyOpen}
            onOpenChange={setHistoryOpen}
          />
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className="relative rounded-full"
                onClick={() => setKnowledgeOpen(true)}
                aria-label="Project knowledge"
              >
                <BookOpenIcon />
                {project.instructions?.trim() && <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-brand" />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>Project knowledge — standing instructions for the AI</TooltipContent>
          </Tooltip>
          <ThemeToggle />
          <span className="mx-1 hidden h-5 w-px bg-border sm:block" />
          <DeployButton deployUrl={project.deploy_url} onClick={() => setDeployOpen(true)} />
          <ShareDialog
            projectId={project.id}
            title={project.title}
            visibility={project.visibility}
            shareSlug={project.share_slug}
            listed={project.listed}
            description={project.description}
            onChange={(v) => setProject((p) => (p ? { ...p, ...v } : p))}
            open={shareOpen}
            onOpenChange={setShareOpen}
          />
          <div className="ml-1">
            <UserMenu />
          </div>
        </div>
        {generating && <div className="shimmer-bar absolute inset-x-0 -bottom-px h-px" />}
      </header>

      <div className="min-h-0 flex-1">
        {isDesktop ? (
          <ResizablePanelGroup orientation="horizontal">
            <ResizablePanel defaultSize="32" minSize="22" maxSize="55">
              {chat}
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel defaultSize="68" minSize="35">
              {workbench}
            </ResizablePanel>
          </ResizablePanelGroup>
        ) : (
          <div className="h-full">
            <div className={cn("h-full", mobileTab !== "chat" && "hidden")}>{chat}</div>
            <div className={cn("h-full", mobileTab !== "preview" && "hidden")}>{workbench}</div>
          </div>
        )}
      </div>

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        onHistory={() => setHistoryOpen(true)}
        onShare={() => setShareOpen(true)}
        onSaveVersion={shortcutSave}
        onDownload={download}
        onKnowledge={() => setKnowledgeOpen(true)}
        onDeploy={() => setDeployOpen(true)}
        autoFix={autoFix.enabled}
        onAutoFixChange={autoFix.setEnabled}
      />
      <DiffDialog
        snapshotId={diffId}
        snapshots={snapshots}
        currentId={project.current_snapshot_id}
        onOpenChange={(o) => !o && setDiffId(null)}
        onRestore={restore}
      />
      <KnowledgeDialog
        projectId={project.id}
        value={project.instructions ?? ""}
        onSaved={(instructions) => setProject((p) => (p ? { ...p, instructions } : p))}
        open={knowledgeOpen}
        onOpenChange={setKnowledgeOpen}
      />
      <DeployDialog
        projectId={project.id}
        title={project.title}
        deployUrl={project.deploy_url}
        deployedAt={project.deployed_at}
        onDeployed={(v) => setProject((p) => (p ? { ...p, ...v } : p))}
        onDownload={download}
        open={deployOpen}
        onOpenChange={setDeployOpen}
      />
    </div>
  );
}

/** Red dot on the Terminal button when the app logged errors. */
function ConsoleErrorDot() {
  const hasErrors = useWorkbench((s) => s.logs.some((l) => l.level === "error"));
  return hasErrors ? <span className="size-1.5 rounded-full bg-destructive" aria-label="Console has errors" /> : null;
}

function TitleInput({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [draft, setDraft] = useState(value);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setDraft(value), [value]);
  return (
    <input
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => draft !== value && onSave(draft)}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      maxLength={80}
      className="font-display min-w-0 max-w-[240px] truncate rounded-md bg-transparent px-1.5 py-0.5 text-xl outline-none hover:bg-muted focus:bg-muted"
      aria-label="Project title"
    />
  );
}

/** Live signal: what the workspace is doing right now. */
function StatusChip({ status, generating, saving, saveFailed }: { status: string; generating: boolean; saving: boolean; saveFailed: boolean }) {
  let label = "Live";
  let dot = "bg-signal";
  let pulse = false;
  if (saveFailed && !saving) {
    // Most important: the person shouldn't close the tab right now.
    label = "Not saved";
    dot = "bg-destructive";
  } else if (generating) {
    label = "Building";
    dot = "bg-brand";
    pulse = true;
  } else if (status === "installing") {
    label = "Installing";
    dot = "bg-brand";
    pulse = true;
  } else if (status === "booting" || status === "starting" || status === "idle") {
    label = "Warming up";
    dot = "bg-brand";
    pulse = true;
  } else if (status === "error") {
    label = "Preview error";
    dot = "bg-amber-500";
  } else if (status === "unsupported") {
    label = "No preview";
    dot = "bg-muted-foreground";
  } else if (saving) {
    label = "Saving";
    dot = "bg-foreground/40";
    pulse = true;
  }
  return (
    <span className="hidden shrink-0 items-center gap-1.5 rounded-full border bg-surface px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground sm:flex">
      <span className="relative flex size-1.5">
        {pulse && <span className={cn("absolute inset-0 animate-ping rounded-full opacity-75", dot)} />}
        <span className={cn("relative size-1.5 rounded-full", dot)} />
      </span>
      {label}
    </span>
  );
}
