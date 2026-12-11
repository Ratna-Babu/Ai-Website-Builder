"use client";

import { ArrowUpRightIcon, CheckCircle2Icon, Loader2Icon, PlugIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { errorFromResponse } from "@/lib/errors";
import { notifyError } from "@/lib/notify";

export type NetlifyStatus = { connected: boolean; hint?: string; account?: string | null };

export const NETLIFY_TOKEN_URL = "https://app.netlify.com/user/applications#personal-access-tokens";

export function useNetlify() {
  const [status, setStatus] = useState<NetlifyStatus | null>(null);
  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/integrations/netlify");
      setStatus(res.ok ? await res.json() : { connected: false });
    } catch {
      setStatus({ connected: false });
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void refresh();
  }, [refresh]);
  return { status, setStatus, refresh };
}

/** The Netlify mark, simplified. */
export function NetlifyMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path fill="currentColor" d="M12 2 2 12l10 10 10-10L12 2Zm0 4.2L17.8 12 12 17.8 6.2 12 12 6.2Z" />
    </svg>
  );
}

export function NetlifyConnect({ status, onChange, className }: { status: NetlifyStatus | null; onChange: (s: NetlifyStatus) => void; className?: string }) {
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);

  async function connect(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/integrations/netlify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (!res.ok) throw await errorFromResponse(res, "Couldn't connect Netlify");
      const data = await res.json();
      setToken("");
      onChange(data);
      toast.success("Netlify connected");
    } catch (err) {
      notifyError(err, { title: "Couldn't connect Netlify", settingsTab: "deploy" });
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    await fetch("/api/integrations/netlify", { method: "DELETE" }).catch(() => {});
    setBusy(false);
    onChange({ connected: false });
  }

  if (!status) {
    return (
      <div className={cn("grid h-24 place-items-center rounded-2xl border", className)}>
        <Loader2Icon className="size-4 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (status.connected) {
    return (
      <div className={cn("flex items-center gap-3 rounded-2xl border bg-card p-4", className)}>
        <div className="grid size-10 place-items-center rounded-xl bg-[#05bdba]/15 text-[#05bdba]">
          <NetlifyMark className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-sm font-medium">
            Netlify <CheckCircle2Icon className="size-3.5 text-signal" />
          </p>
          <p className="truncate font-mono text-[11px] text-muted-foreground">
            {status.account ? `${status.account} · ` : ""}token ••••{status.hint}
          </p>
        </div>
        <Button size="sm" variant="ghost" className="rounded-full text-muted-foreground" onClick={disconnect} disabled={busy}>
          Disconnect
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={connect} className={cn("space-y-3 rounded-2xl border bg-card p-4", className)}>
      <div className="flex items-start gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#05bdba]/15 text-[#05bdba]">
          <NetlifyMark className="size-5" />
        </div>
        <div className="text-sm">
          <p className="font-medium">Connect Netlify</p>
          <p className="text-muted-foreground">
            Paste a personal access token. It&apos;s encrypted on the server and only used to publish your projects to your own Netlify account.
          </p>
        </div>
      </div>
      <div className="flex gap-2">
        <Input
          type="password"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="nfp_…"
          autoComplete="off"
          className="rounded-full font-mono text-xs"
          aria-label="Netlify personal access token"
        />
        <Button type="submit" size="sm" className="h-9 rounded-full" disabled={busy || token.trim().length < 10}>
          {busy ? <Loader2Icon className="animate-spin" /> : <PlugIcon />} Connect
        </Button>
      </div>
      <a href={NETLIFY_TOKEN_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        Create a token on Netlify <ArrowUpRightIcon className="size-3" />
      </a>
    </form>
  );
}
