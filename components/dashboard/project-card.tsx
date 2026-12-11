"use client";

import { formatDistanceToNow } from "date-fns";
import { ArrowUpRightIcon, CopyIcon, GlobeIcon, MoreHorizontalIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { createProject } from "@/lib/projects";
import { createClient } from "@/lib/supabase/client";
import type { ProjectSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { friendlyDbError } from "@/lib/errors";
import { notifyError } from "@/lib/notify";

function hue(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

function slugify(t: string) {
  return t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "untitled";
}

/** Rename / duplicate / delete, shared by grid cards and list rows. */
function useProjectActions(project: ProjectSummary, onChanged: () => void) {
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [title, setTitle] = useState(project.title);

  async function rename(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await createClient().from("projects").update({ title: title.trim() || "Untitled project" }).eq("id", project.id);
    if (error) return void notifyError(friendlyDbError(error, "rename this project"));
    setRenaming(false);
    onChanged();
  }

  async function duplicate() {
    try {
      const { data, error } = await createClient().from("projects").select("files, title").eq("id", project.id).single();
      if (error) throw error;
      await createProject({ title: `${data.title} (copy)`, files: data.files });
      toast.success("Duplicated");
      onChanged();
    } catch (err) {
      notifyError(friendlyDbError(err, "duplicate this project"), { retry: duplicate });
    }
  }

  async function remove() {
    const { error } = await createClient().from("projects").delete().eq("id", project.id);
    if (error) return void notifyError(friendlyDbError(error, "delete this project"), { retry: remove });
    toast.success("Project deleted");
    onChanged();
  }

  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label="Project actions" className="rounded-full">
          <MoreHorizontalIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => setRenaming(true)}>
          <PencilIcon /> Rename
        </DropdownMenuItem>
        <DropdownMenuItem onClick={duplicate}>
          <CopyIcon /> Duplicate
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={() => setDeleting(true)}>
          <Trash2Icon /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const dialogs = (
    <>
      <Dialog open={renaming} onOpenChange={setRenaming}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-normal">Rename project</DialogTitle>
          </DialogHeader>
          <form onSubmit={rename} className="space-y-4">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus maxLength={80} />
            <DialogFooter>
              <Button type="submit" className="rounded-full">
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{project.title}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes the project, its chat and every version. Shared links stop working.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={remove}>
              Delete forever
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );

  return { menu, dialogs };
}

export function Thumb({ project }: { project: Pick<ProjectSummary, "id" | "title" | "thumbnail_url"> }) {
  const h = hue(project.id);
  const [state, setState] = useState<"loading" | "loaded" | "failed">("loading");
  if (project.thumbnail_url && state !== "failed") {
    return (
      <div className="relative size-full overflow-hidden" style={{ background: `oklch(0.93 0.02 ${h})` }}>
        {state === "loading" && <div className="shimmer-bar absolute inset-0 opacity-15" />}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={project.thumbnail_url}
          alt=""
          loading="lazy"
          decoding="async"
          ref={(img) => {
            // Cached images can finish before React attaches onLoad.
            if (img?.complete && img.naturalWidth > 0 && state === "loading") setState("loaded");
          }}
          onLoad={() => setState("loaded")}
          onError={() => setState("failed")}
          className={cn(
            "size-full object-cover object-top transition duration-700 group-hover:scale-[1.03]",
            state === "loaded" ? "opacity-100" : "opacity-0",
          )}
        />
      </div>
    );
  }
  return (
    <div className="relative size-full overflow-hidden" style={{ background: `oklch(0.93 0.04 ${h})` }}>
      <div className="bg-dots absolute inset-0 opacity-40" />
      <span
        className="font-display absolute -bottom-6 -right-2 select-none text-[9rem] leading-none"
        style={{ color: `oklch(0.55 0.13 ${h})` }}
      >
        {project.title.slice(0, 1).toUpperCase()}
      </span>
      <div className="absolute left-4 top-4 space-y-1.5">
        <div className="h-2 w-24 rounded-sm" style={{ background: `oklch(0.4 0.08 ${h} / 0.5)` }} />
        <div className="h-2 w-16 rounded-sm" style={{ background: `oklch(0.4 0.08 ${h} / 0.3)` }} />
      </div>
    </div>
  );
}

export function ProjectCard({ project, onChanged, index = 0 }: { project: ProjectSummary; onChanged: () => void; index?: number }) {
  const { menu, dialogs } = useProjectActions(project, onChanged);
  return (
    <div className="group animate-rise relative" style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}>
      <a
        href={`/project/${project.id}`}
        className="block overflow-hidden rounded-2xl border bg-card transition duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_24px_50px_-28px_color-mix(in_oklch,var(--foreground)_70%,transparent)]"
      >
        <div className="flex items-center gap-1.5 border-b bg-surface px-3 py-2">
          <span className="size-2 rounded-full bg-foreground/15" />
          <span className="size-2 rounded-full bg-foreground/15" />
          <span className="size-2 rounded-full bg-foreground/15" />
          <span className="ml-2 truncate rounded-md bg-background px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
            {slugify(project.title)}.app
          </span>
          {project.visibility === "public" && <GlobeIcon className="ml-auto size-3 shrink-0 text-signal" aria-label="Public" />}
        </div>
        <div className="aspect-[16/10] overflow-hidden">
          <Thumb project={project} />
        </div>
      </a>
      <div className="flex items-start gap-2 px-1 pt-3">
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-medium">{project.title}</h3>
          <p className="label-mono mt-1 flex items-center gap-2 normal-case tracking-normal">
            edited {formatDistanceToNow(new Date(project.updated_at), { addSuffix: true })}
            {project.deploy_url && (
              <a
                href={project.deploy_url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 rounded-full bg-signal/15 px-1.5 py-px text-[10px] text-foreground hover:bg-signal/25"
              >
                <span className="size-1.5 rounded-full bg-signal" /> live
              </a>
            )}
          </p>
        </div>
        {menu}
      </div>
      {dialogs}
    </div>
  );
}

export function ProjectRow({ project, onChanged }: { project: ProjectSummary; onChanged: () => void }) {
  const { menu, dialogs } = useProjectActions(project, onChanged);
  return (
    <div className="group flex items-center gap-4 border-b px-4 py-3 last:border-b-0 hover:bg-muted/40">
      <div className="h-10 w-16 shrink-0 overflow-hidden rounded-md border">
        <Thumb project={project} />
      </div>
      <a href={`/project/${project.id}`} className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-medium">{project.title}</span>
          {project.visibility === "public" && <GlobeIcon className="size-3 text-signal" />}
        </div>
        <div className="font-mono text-[11px] text-muted-foreground">{slugify(project.title)}.app</div>
      </a>
      <span className="hidden font-mono text-[11px] text-muted-foreground sm:block">
        {formatDistanceToNow(new Date(project.updated_at), { addSuffix: true })}
      </span>
      <a href={`/project/${project.id}`} className="text-muted-foreground opacity-0 transition group-hover:opacity-100" aria-label="Open">
        <ArrowUpRightIcon className="size-4" />
      </a>
      {menu}
      {dialogs}
    </div>
  );
}
