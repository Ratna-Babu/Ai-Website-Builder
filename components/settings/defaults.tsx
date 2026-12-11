"use client";

import { useState } from "react";
import { toast } from "sonner";

import { ModelPicker } from "@/components/model-picker";
import { Button } from "@/components/ui/button";
import { useModels } from "@/hooks/use-models";
import { refreshProfile, useUser } from "@/hooks/use-user";
import { DEFAULT_MODEL } from "@/lib/ai/registry";
import { createClient } from "@/lib/supabase/client";
import { friendlyDbError } from "@/lib/errors";
import { notifyError } from "@/lib/notify";

export function DefaultsSettings() {
  const { user, profile } = useUser();
  const models = useModels();
  const [value, setValue] = useState<string | null>(null);
  const current = value ?? profile?.default_model ?? DEFAULT_MODEL;

  async function save() {
    if (!user) return;
    const { error } = await createClient().from("profiles").update({ default_model: current }).eq("id", user.id);
    if (error) return void notifyError(friendlyDbError(error, "save your default model"));
    localStorage.setItem("forgely:model", current);
    refreshProfile();
    toast.success("Default model saved");
  }

  return (
    <div className="max-w-lg rounded-xl border bg-card p-5">
      <h3 className="font-medium">Default model for new projects</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        You can always switch models per message from the chat. Models without a configured key are disabled.
      </p>
      <div className="mt-4 flex items-center gap-3">
        <div className="rounded-lg border">
          <ModelPicker value={current} onChange={setValue} available={models?.available} customModels={models?.customModels} />
        </div>
        <Button onClick={save} disabled={!user}>
          Save
        </Button>
      </div>
    </div>
  );
}
