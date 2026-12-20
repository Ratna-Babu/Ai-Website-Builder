"use client";

import { ArrowUpRightIcon, CheckIcon, CompassIcon, CopyIcon, GitForkIcon, GlobeIcon, LockIcon } from "lucide-react";
import { nanoid } from "nanoid";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { friendlyDbError } from "@/lib/errors";
import { notifyError } from "@/lib/notify";

type Props = {
  projectId: string;
  title: string;
  visibility: "private" | "public";
  shareSlug: string | null;
  listed: boolean;
  /** Short description shown in the Explore popup. */
  description?: string | null;
  onChange: (v: { visibility?: "private" | "public"; share_slug?: string | null; listed?: boolean; description?: string | null }) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export function ShareDialog({ projectId, title, visibility, shareSlug, listed, description, onChange, open: openProp, onOpenChange }: Props) {
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const setOpen = onOpenChange ?? setOpenState;
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [draft, setDraft] = useState(description ?? "");
  const [savedDescription, setSavedDescription] = useState(description ?? "");
  if ((description ?? "") !== savedDescription) {
    setSavedDescription(description ?? "");
    setDraft(description ?? "");
  }
  const isPublic = visibility === "public";
  const url = shareSlug && typeof window !== "undefined" ? `${window.location.origin}/share/${shareSlug}` : "";

  async function toggle(next: boolean) {
    setBusy(true);
    const update = next
      ? { visibility: "public" as const, share_slug: shareSlug ?? nanoid(10), listed: true }
      : { visibility: "private" as const, share_slug: shareSlug, listed: false };
    const { error } = await createClient().from("projects").update(update).eq("id", projectId);
    setBusy(false);
    if (error) return void notifyError(friendlyDbError(error, next ? "share this project" : "make this project private"));
    onChange(update);
  }

  async function toggleListed(next: boolean) {
    setBusy(true);
    const { error } = await createClient().from("projects").update({ listed: next }).eq("id", projectId);
    setBusy(false);
    if (error) return void notifyError(friendlyDbError(error, "change the Explore listing"));
    onChange({ listed: next });
    if (next) toast.success("Listed in Explore");
  }

  async function saveDescription() {
    const next = draft.trim().slice(0, 400);
    if (next === (description ?? "").trim()) return;
    const { error } = await createClient()
      .from("projects")
      .update({ description: next || null })
      .eq("id", projectId);
    if (error) return void notifyError(friendlyDbError(error, "save the description"), { retry: () => void saveDescription() });
    onChange({ description: next || null });
    toast.success("Description saved");
  }

  async function copy() {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)} className="rounded-full bg-brand text-brand-foreground hover:bg-brand/90">
        {isPublic ? <GlobeIcon /> : <ArrowUpRightIcon />} Share
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-md">
          <DialogHeader className="p-5 pb-4">
            <div className="label-mono">Publish</div>
            <DialogTitle className="font-display text-3xl font-normal">
              Show it <em className="text-ember">off</em>.
            </DialogTitle>
            <DialogDescription>
              Projects are public and listed in Explore by default, so anyone can view the live app and fork their own copy. Your project stays
              yours. Switch sharing off to keep it private.
            </DialogDescription>
          </DialogHeader>

          {/* ticket */}
          <div className="relative mx-5 mb-5 overflow-hidden rounded-2xl border bg-surface">
            <div className="flex items-center gap-3 p-4">
              <div className={cn("grid size-10 place-items-center rounded-xl border bg-background transition", isPublic && "border-signal/40")}>
                {isPublic ? <GlobeIcon className="size-4 text-signal" /> : <LockIcon className="size-4 text-muted-foreground" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{title}</p>
                <p className="text-xs text-muted-foreground">{isPublic ? "Live · anyone with the link" : "Private · only you"}</p>
              </div>
              <Switch checked={isPublic} disabled={busy} onCheckedChange={toggle} aria-label="Public link" />
            </div>
            <div className="relative border-t border-dashed">
              <span className="absolute -left-2 -top-2 size-4 rounded-full border bg-background" />
              <span className="absolute -right-2 -top-2 size-4 rounded-full border bg-background" />
            </div>
            <div className={cn("p-4 transition", !isPublic && "pointer-events-none opacity-40 blur-[1px]")}>
              <div className="flex items-center gap-2 rounded-full border bg-background py-1 pl-3 pr-1">
                <span className="min-w-0 flex-1 truncate font-mono text-xs">{isPublic && url ? url.replace(/^https?:\/\//, "") : "forgely.app/share/••••••••"}</span>
                <Button size="xs" variant="secondary" className="rounded-full" onClick={copy} disabled={!isPublic}>
                  {copied ? <CheckIcon /> : <CopyIcon />} {copied ? "Copied" : "Copy"}
                </Button>
              </div>
              <label className="mt-3 flex cursor-pointer items-center gap-3 rounded-xl border bg-background p-3">
                <CompassIcon className="size-4 shrink-0 text-brand" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">List in Explore</span>
                  <span className="block text-xs text-muted-foreground">Feature it in the public gallery so others can discover and remix it.</span>
                </span>
                <Switch checked={listed} disabled={busy || !isPublic} onCheckedChange={toggleListed} aria-label="List in Explore" />
              </label>
              {listed && isPublic && (
                <div className="animate-rise mt-3 space-y-1.5">
                  <label htmlFor="explore-description" className="flex items-center justify-between text-xs font-medium">
                    Description <span className="font-normal text-muted-foreground">{draft.length}/400</span>
                  </label>
                  <Textarea
                    id="explore-description"
                    value={draft}
                    maxLength={400}
                    rows={3}
                    onChange={(e) => setDraft(e.target.value)}
                    onBlur={saveDescription}
                    placeholder="What is it, and what's neat about it? Shown when people open it in Explore."
                    className="resize-none bg-background text-sm"
                  />
                  <p className="text-[11px] text-muted-foreground">Left empty, Explore shows the prompt the project started from.</p>
                </div>
              )}
              <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <GitForkIcon className="size-3" /> Visitors can fork
                </span>
                {isPublic && url && (
                  <a href={url} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-foreground">
                    Open <ArrowUpRightIcon className="size-3" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
