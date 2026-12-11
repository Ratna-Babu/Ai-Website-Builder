"use client";

import { Loader2Icon, MailCheckIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { Captcha, captchaEnabled } from "@/components/auth/captcha";
import { Divider, OAuthButtons } from "@/components/auth/oauth-buttons";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { friendlyAuthError } from "@/lib/errors";
import { notifyError } from "@/lib/notify";

function safeNext(next: string | null) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
}

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [magic, setMagic] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaKey, setCaptchaKey] = useState(0);

  const callback = () => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (captchaEnabled && !captchaToken) return;
    setBusy(true);
    const supabase = createClient();
    const captcha = captchaToken ?? undefined;
    try {
      if (magic) {
        const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: callback(), captchaToken: captcha } });
        if (error) throw error;
        setSent(email);
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: callback(), data: { full_name: name }, captchaToken: captcha },
        });
        if (error) throw error;
        if (data.session) {
          router.replace(next);
          router.refresh();
        } else setSent(email);
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password, options: { captchaToken: captcha } });
        if (error) throw error;
        router.replace(next);
        router.refresh();
      }
    } catch (err) {
      notifyError(friendlyAuthError(err));
    } finally {
      setBusy(false);
      // Captcha tokens are single-use: get a fresh one for the next attempt.
      if (captchaEnabled) {
        setCaptchaToken(null);
        setCaptchaKey((k) => k + 1);
      }
    }
  }

  if (sent) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <div className="grid size-12 place-items-center rounded-full bg-brand/10 text-brand">
            <MailCheckIcon />
          </div>
          <h2 className="text-lg font-semibold">Check your email</h2>
          <p className="text-sm text-muted-foreground">
            We sent a link to <span className="font-medium text-foreground">{sent}</span>. Click it to continue.
          </p>
          <Button variant="ghost" size="sm" onClick={() => setSent(null)}>
            Use a different email
          </Button>
        </CardContent>
      </Card>
    );
  }

  const isSignup = mode === "signup";
  return (
    <div className="animate-rise">
      <div className="label-mono">{isSignup ? "New studio" : "Welcome back"}</div>
      <h1 className="font-display mt-3 text-5xl leading-none">
        {isSignup ? (
          <>
            Open your <em className="text-ember">studio</em>.
          </>
        ) : (
          <>
            Back to the <em className="text-ember">bench</em>.
          </>
        )}
      </h1>
      <p className="mt-3 text-sm text-muted-foreground">
        {isSignup ? "Free to start. Bring any model you like." : "Your projects are right where you left them."}
      </p>
      <div className="mt-8">
        <OAuthButtons next={next} />
        <Divider label="or with email" />
        <form onSubmit={onSubmit} className="space-y-3">
          {isSignup && !magic && (
            <div className="space-y-1.5">
              <Label htmlFor="name">Name</Label>
              <Input className="h-10" id="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Ada Lovelace" />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input className="h-10" id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" />
          </div>
          {!magic && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                {!isSignup && (
                  <Link href="/forgot-password" className="text-xs text-muted-foreground hover:text-foreground">
                    Forgot?
                  </Link>
                )}
              </div>
              <Input
                className="h-10"
                id="password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={isSignup ? "new-password" : "current-password"}
                placeholder={isSignup ? "At least 8 characters" : ""}
              />
            </div>
          )}
          <Captcha key={captchaKey} onToken={setCaptchaToken} />
          <Button
            type="submit"
            className="h-10 w-full rounded-full bg-brand text-brand-foreground hover:bg-brand/90"
            disabled={busy || (captchaEnabled && !captchaToken)}
          >
            {busy && <Loader2Icon className="animate-spin" />}
            {magic ? "Email me a magic link" : isSignup ? "Create account" : "Log in"}
          </Button>
          <Button type="button" variant="ghost" size="sm" className="w-full text-muted-foreground" onClick={() => setMagic((m) => !m)}>
            {magic ? "Use a password instead" : "Use a magic link instead"}
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-muted-foreground">
          {isSignup ? "Already have an account? " : "New here? "}
          <Link href={`${isSignup ? "/login" : "/signup"}?next=${encodeURIComponent(next)}`} className="font-medium text-foreground hover:underline">
            {isSignup ? "Log in" : "Create an account"}
          </Link>
        </p>
      </div>
    </div>
  );
}
