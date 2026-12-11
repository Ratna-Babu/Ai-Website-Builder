"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { friendlyAuthError } from "@/lib/errors";
import { notifyError } from "@/lib/notify";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await createClient().auth.updateUser({ password });
    setBusy(false);
    if (error) return void notifyError(friendlyAuthError(error));
    toast.success("Password updated");
    router.replace("/dashboard");
  }

  return (
    <div className="animate-rise">
      <div>
        <h1 className="font-display text-5xl leading-none">Choose a new password</h1>
      </div>
      <div className="mt-8">
        <form onSubmit={submit} className="space-y-3">
          <Input className="h-10" type="password" required minLength={8} placeholder="New password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <Button className="h-10 w-full rounded-full bg-brand text-brand-foreground hover:bg-brand/90" disabled={busy}>
            Update password
          </Button>
        </form>
      </div>
    </div>
  );
}
