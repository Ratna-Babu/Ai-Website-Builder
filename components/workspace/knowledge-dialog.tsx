"use client";

import { BookOpenIcon, Loader2Icon, PlusIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { friendlyDbError } from "@/lib/errors";
import { notifyError } from "@/lib/notify";

const MAX = 4000;

const STARTERS = [
  "Brand: name is …, tagline is …",
  "Colors: primary #…, accent #…, use a warm off-white background",
  "Typography: headings in a serif, body in Inter",
  "Tone of voice: confident, plain English, no buzzwords",
  "Always: keep components under 150 lines, use lucide-react icons",
  "Never: use stock photos of people",
];

type Props = {
  projectId: string;
  value: string;
  onSaved: (v: string) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function KnowledgeDialog({ projectId, value, onSaved, open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 p-0 sm:max-w-xl">
        {/* Remount the editor on open so it starts from the saved value. */}
        {open && <Editor projectId={projectId} value={value} onSaved={onSaved} onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function Editor({ projectId, value, onSaved, onClose }: { projectId: string; value: string; onSaved: (v: string) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    const next = draft.trim().slice(0, MAX);
    const { error } = await createClient().from("projects").update({ instructions: next }).eq("id", projectId);
    setSaving(false);
    if (error) return void notifyError(friendlyDbError(error, "save the project knowledge"));
    onSaved(next);
    toast.success("Knowledge saved — the AI will follow it from the next message");
    onClose();
  }

  return (
    <>
      <DialogHeader className="border-b p-5">
        <div className="label-mono flex items-center gap-1.5">
          <BookOpenIcon className="size-3" /> Project knowledge
        </div>
        <DialogTitle className="font-display text-3xl font-normal">
          House <em className="text-ember">rules</em>.
        </DialogTitle>
        <DialogDescription>
          Standing instructions sent with every message in this project — brand, style, constraints. Write them once instead of repeating them.
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-3 p-5">
        <Textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value.slice(0, MAX))}
          rows={9}
          autoFocus
          placeholder={"e.g.\nBrand: Tidepool — a surf school in Lisbon\nColors: deep teal #0f4c5c, sand #f4e9d8\nAlways write copy in a friendly, outdoorsy voice"}
          className="min-h-48 resize-y font-mono text-[12.5px] leading-relaxed"
        />
        <div className="flex flex-wrap gap-1.5">
          {STARTERS.map((s) => (
            <button
              key={s}
              onClick={() => setDraft((d) => (d.trim() ? `${d.trimEnd()}\n${s}` : s).slice(0, MAX))}
              className="flex items-center gap-1 rounded-full border bg-surface px-2.5 py-1 text-[11.5px] text-muted-foreground transition hover:border-brand/40 hover:text-foreground"
            >
              <PlusIcon className="size-3" /> {s.split(":")[0]}
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between border-t bg-surface px-5 py-3">
        <span className={cn("font-mono text-[11px] text-muted-foreground", draft.length > MAX * 0.9 && "text-amber-500")}>
          {draft.length}/{MAX}
        </span>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" className="rounded-full" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" className="rounded-full" onClick={save} disabled={saving || draft.trim() === value.trim()}>
            {saving && <Loader2Icon className="animate-spin" />} Save
          </Button>
        </div>
      </div>
    </>
  );
}
