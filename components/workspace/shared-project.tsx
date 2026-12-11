"use client";

import { CodeIcon, EyeIcon, GitForkIcon, Loader2Icon } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Logo, LogoMark } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { CodePanel } from "@/components/workspace/code-panel";
import { PreviewPanel } from "@/components/workspace/preview-panel";
import { LikeButton } from "@/components/explore/like-button";
import { useUser } from "@/hooks/use-user";
import { fetchLikeStatus, type LikeStatus } from "@/lib/explore";
import { createProject } from "@/lib/projects";
import { createClient } from "@/lib/supabase/client";
import { ensureIsolated, hardNavigate } from "@/lib/workspace/isolation";
import { withManagedFiles } from "@/lib/template/files";
import type { FileMap } from "@/lib/types";
import { cn } from "@/lib/utils";
import { runtime } from "@/lib/webcontainer/runtime";
import { useWorkbench } from "@/stores/workbench";
import { notifyError } from "@/lib/notify";

type Shared = { id: string; title: string; files: FileMap; owner_id: string };

export function SharedProject() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { user } = useUser();
  const [project, setProject] = useState<Shared | null>(null);
  const [missing, setMissing] = useState(false);
  const [forking, setForking] = useState(false);
  const [likes, setLikes] = useState<LikeStatus | null>(null);
  const view = useWorkbench((s) => s.view);
  const set = useWorkbench((s) => s.set);

  useEffect(() => {
    if (!ensureIsolated()) return;
    let alive = true;
    createClient()
      .from("projects")
      .select("id, title, files, owner_id")
      .eq("share_slug", slug)
      .eq("visibility", "public")
      .maybeSingle()
      .then(({ data }) => {
        if (!alive) return;
        if (!data) return setMissing(true);
        const files = withManagedFiles(data.files as FileMap);
        useWorkbench.getState().reset(files);
        setProject({ ...(data as Shared), files });
        runtime.load(`share:${data.id}`, files);
      });
    const offs = [
      runtime.status.on((st) => set({ status: st.status, statusMessage: st.message })),
      runtime.serverReady.on((url) => set({ previewUrl: url })),
    ];
    return () => {
      alive = false;
      offs.forEach((o) => o());
    };
  }, [slug, set]);

  // Re-read when the session changes, so "liked by me" is right after signing in.
  const projectId = project?.id;
  useEffect(() => {
    if (!projectId) return;
    let live = true;
    fetchLikeStatus(projectId).then((s) => live && setLikes(s));
    return () => {
      live = false;
    };
  }, [projectId, user?.id]);

  async function fork() {
    if (!project) return;
    if (!user) return router.push(`/login?next=/share/${slug}`);
    setForking(true);
    try {
      const id = await createProject({ title: `${project.title} (fork)`, files: project.files, forkedFrom: project.id });
      hardNavigate(`/project/${id}`);
    } catch (err) {
      notifyError(err, { title: "Couldn't fork this project", retry: () => void fork() });
      setForking(false);
    }
  }

  if (missing)
    return (
      <div className="grid min-h-screen place-items-center text-center">
        <div>
          <div className="label-mono">404 · link</div>
          <p className="font-display mt-2 text-4xl">This one&apos;s <em className="text-ember">private</em>.</p>
          <p className="mt-1 text-sm text-muted-foreground">The link may be wrong, or the owner made it private.</p>
          <Button className="mt-6 rounded-full" asChild>
            <Link href="/">Go home</Link>
          </Button>
        </div>
      </div>
    );

  if (!project)
    return (
      <div className="bg-dots grid min-h-screen place-items-center">
        <div className="flex flex-col items-center gap-3">
          <LogoMark className="size-10 animate-pulse" />
          <span className="label-mono shimmer-text">Fetching the build</span>
        </div>
      </div>
    );

  return (
    <div className="flex h-screen flex-col">
      <header className="flex h-13 shrink-0 items-center gap-3 border-b px-3">
        {/* Logo is itself a link — don't wrap it in another one. */}
        <Logo className="shrink-0" />
        <span className="text-muted-foreground/40">/</span>
        <span className="font-display truncate text-xl">{project.title}</span>
        <span className="label-mono hidden rounded-full border bg-surface px-2 py-0.5 sm:inline">Public</span>
        <div className="ml-3 flex rounded-full border bg-surface p-0.5">
          {(["preview", "code"] as const).map((v) => (
            <button
              key={v}
              onClick={() => set({ view: v })}
              className={cn(
                "flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium capitalize text-muted-foreground transition",
                view === v && "bg-background text-foreground shadow-sm",
              )}
            >
              {v === "preview" ? <EyeIcon className="size-3.5" /> : <CodeIcon className="size-3.5" />} {v}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          {likes?.listed && (
            <LikeButton
              projectId={project.id}
              count={likes.like_count}
              liked={likes.liked_by_me}
              mine={user?.id === project.owner_id}
              className="py-1"
            />
          )}
          {user?.id !== project.owner_id && (
            <Button size="sm" onClick={fork} disabled={forking} className="rounded-full bg-brand text-brand-foreground hover:bg-brand/90">
              {forking ? <Loader2Icon className="animate-spin" /> : <GitForkIcon />} Fork &amp; remix
            </Button>
          )}
          {user?.id === project.owner_id && (
            <Button size="sm" variant="outline" className="rounded-full" asChild>
              <a href={`/project/${project.id}`}>Open in editor</a>
            </Button>
          )}
        </div>
      </header>
      <div className="relative min-h-0 flex-1">
        <div className={cn("absolute inset-0", view !== "preview" && "invisible")}>
          <PreviewPanel readOnly />
        </div>
        <div className={cn("absolute inset-0", view !== "code" && "invisible")}>
          <CodePanel readOnly />
        </div>
      </div>
    </div>
  );
}
