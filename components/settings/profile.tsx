"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { refreshProfile, useUser } from "@/hooks/use-user";
import { createClient } from "@/lib/supabase/client";
import { friendlyDbError } from "@/lib/errors";
import { notifyError } from "@/lib/notify";

export function ProfileSettings() {
  const { user, profile } = useUser();
  const [name, setName] = useState("");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (profile?.display_name) setName(profile.display_name);
  }, [profile?.display_name]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const { error } = await createClient().from("profiles").update({ display_name: name.trim() }).eq("id", user.id);
    if (error) return void notifyError(friendlyDbError(error, "save your profile"));
    refreshProfile();
    toast.success("Profile updated");
  }

  return (
    <form onSubmit={save} className="max-w-lg space-y-4 rounded-xl border bg-card p-5">
      <div className="space-y-1.5">
        <Label>Email</Label>
        <Input value={user?.email ?? ""} disabled />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="display">Display name</Label>
        <Input id="display" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
        <p className="text-xs text-muted-foreground">
          Shown as the maker of projects you list in Explore. Your email is never shown; a name that is just your email&apos;s first part stays hidden.
        </p>
      </div>
      <Button type="submit">Save changes</Button>
    </form>
  );
}
