"use client";

import Link from "next/link";
import { useState } from "react";

import { Captcha, captchaEnabled } from "@/components/auth/captcha";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { friendlyAuthError } from "@/lib/errors";
import { notifyError } from "@/lib/notify";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaKey, setCaptchaKey] = useState(0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (captchaEnabled && !captchaToken) return;
    setBusy(true);
    const { error } = await createClient().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      captchaToken: captchaToken ?? undefined,
    });
    setBusy(false);
    if (captchaEnabled) {
      setCaptchaToken(null);
      setCaptchaKey((k) => k + 1);
    }
    if (error) notifyError(friendlyAuthError(error));
    else setSent(true);
  }

  return (
    <div className="animate-rise">
      <div>
        <h1 className="font-display text-5xl leading-none">Reset your password</h1>
        <p className="mt-3 text-sm text-muted-foreground">{sent ? "Check your inbox for a reset link." : "We'll email you a link to set a new password."}</p>
      </div>
      <div className="mt-8">
        {!sent && (
          <form onSubmit={submit} className="space-y-3">
            <Input className="h-10" type="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Captcha key={captchaKey} onToken={setCaptchaToken} />
            <Button className="h-10 w-full rounded-full bg-brand text-brand-foreground hover:bg-brand/90" disabled={busy || (captchaEnabled && !captchaToken)}>
              Send reset link
            </Button>
          </form>
        )}
        <p className="mt-4 text-center text-sm">
          <Link href="/login" className="text-muted-foreground hover:text-foreground">
            Back to log in
          </Link>
        </p>
      </div>
    </div>
  );
}
