"use client";

import { CheckCircle2Icon, ExternalLinkIcon, Loader2Icon, PlugZapIcon, ShieldCheckIcon, Trash2Icon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { invalidateModels } from "@/hooks/use-models";
import { PROVIDERS, type ProviderInfo } from "@/lib/ai/registry";
import type { ApiKeyPublic } from "@/lib/types";
import { errorFromResponse } from "@/lib/errors";
import { notifyError } from "@/lib/notify";

type Availability = Record<string, "own" | "platform">;

export function ApiKeysSettings() {
  const [keys, setKeys] = useState<ApiKeyPublic[] | null>(null);
  const [available, setAvailable] = useState<Availability>({});
  const [editing, setEditing] = useState<ProviderInfo | null>(null);
  const [testing, setTesting] = useState<string | null>(null);

  const load = useCallback(async () => {
    const get = async (url: string) => {
      const r = await fetch(url);
      if (!r.ok) throw await errorFromResponse(r, "Couldn't load your keys");
      return r.json();
    };
    const [k, m] = await Promise.all([get("/api/keys"), get("/api/models")]);
    setKeys(k.keys ?? []);
    setAvailable(m.available ?? {});
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load().catch((e) => notifyError(e, { title: "Couldn't load your API keys", retry: () => void load().catch(notifyError) }));
  }, [load]);

  async function remove(provider: string) {
    let res: Response;
    try {
      res = await fetch(`/api/keys?provider=${provider}`, { method: "DELETE" });
    } catch (err) {
      return void notifyError(err);
    }
    if (!res.ok) return void notifyError(await errorFromResponse(res, "Couldn't remove the key"));
    invalidateModels();
    toast.success("Key removed");
    load();
  }

  async function test(provider: string) {
    setTesting(provider);
    try {
      const res = await fetch("/api/keys/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider }),
      });
      if (!res.ok) throw await errorFromResponse(res, "Couldn't test the key");
      const data = await res.json();
      if (data.ok) toast.success(`Connection works (${data.modelId})`);
      else toast.error("The test call failed", { description: data.error ?? "The provider returned an error.", duration: 10000 });
    } catch (err) {
      notifyError(err, { title: "Couldn't test the key" });
    } finally {
      setTesting(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-xl border bg-muted/40 p-4 text-sm">
        <ShieldCheckIcon className="mt-0.5 size-4 shrink-0 text-emerald-500" />
        <p className="text-muted-foreground">
          Your keys are encrypted with AES-256-GCM on the server and are never sent back to the browser. They&apos;re only used
          to call the provider on your behalf. Usage is billed by the provider to your account.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {PROVIDERS.map((p) => {
          const key = keys?.find((k) => k.provider === p.id);
          const status = available[p.id];
          return (
            <div
              key={p.id}
              className={`relative flex flex-col overflow-hidden rounded-2xl border bg-card p-5 transition hover:border-brand/30 ${key || status ? "" : ""}`}
            >
              {(key || status) && <span className="absolute inset-y-0 left-0 w-0.5 bg-signal" />}
              <div className="flex items-center gap-2">
                <span className={`size-2 rounded-full ${key || status ? "bg-signal" : "bg-muted-foreground/30"}`} />
                <h3 className="font-display text-2xl leading-none">{p.name}</h3>
                {key ? (
                  <Badge variant="secondary" className="gap-1 text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2Icon className="size-3" /> {p.needsBaseUrl ? "Configured" : key.key_hint}
                  </Badge>
                ) : status === "platform" ? (
                  <Badge variant="secondary" className="text-sky-600 dark:text-sky-400">
                    Included
                  </Badge>
                ) : null}
                {p.keyUrl && (
                  <a href={p.keyUrl} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                    Get a key <ExternalLinkIcon className="size-3" />
                  </a>
                )}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {p.needsBaseUrl
                  ? key?.base_url
                    ? `${key.base_url} · ${key.model_ids?.join(", ")}`
                    : "Ollama, LM Studio, Together, Fireworks, vLLM or any OpenAI-compatible server."
                  : p.models.map((m) => m.label).slice(0, 3).join(" · ")}
              </p>
              <div className="mt-4 flex items-center gap-2">
                <Button size="sm" variant={key ? "outline" : "default"} className="rounded-full" onClick={() => setEditing(p)} disabled={keys === null}>
                  {key ? "Replace" : "Add key"}
                </Button>
                {(key || status) && (
                  <Button size="sm" variant="ghost" onClick={() => test(p.id)} disabled={testing === p.id}>
                    {testing === p.id ? <Loader2Icon className="animate-spin" /> : <PlugZapIcon />} Test
                  </Button>
                )}
                {key && (
                  <Button size="sm" variant="ghost" className="ml-auto text-destructive" onClick={() => remove(p.id)} aria-label={`Remove ${p.name} key`}>
                    <Trash2Icon />
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <KeyDialog
        provider={editing}
        existing={keys?.find((k) => k.provider === editing?.id)}
        onClose={() => setEditing(null)}
        onSaved={() => {
          invalidateModels();
          setEditing(null);
          load();
        }}
      />
    </div>
  );
}

function KeyDialog({
  provider,
  existing,
  onClose,
  onSaved,
}: {
  provider: ProviderInfo | null;
  existing?: ApiKeyPublic;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [apiKey, setApiKey] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [models, setModels] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setApiKey("");
    setBaseUrl(existing?.base_url ?? "");
    setModels(existing?.model_ids?.join(", ") ?? "");
  }, [provider, existing]);

  if (!provider) return null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: provider!.id,
          apiKey,
          baseUrl: baseUrl || undefined,
          modelIds: models
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      if (!res.ok) throw await errorFromResponse(res, "Couldn't save the key");
      toast.success(`${provider!.name} key saved`);
      onSaved();
    } catch (err) {
      notifyError(err, { title: "Couldn't save the key" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{provider.name} API key</DialogTitle>
          <DialogDescription>
            {existing ? "Saving replaces your existing key." : "Paste your key. It's encrypted before being stored."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          {provider.needsBaseUrl && (
            <div className="space-y-1.5">
              <Label htmlFor="base">Base URL</Label>
              <Input id="base" required placeholder="http://localhost:11434/v1" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} />
              <p className="text-xs text-muted-foreground">
                Must be reachable from the server running this app (localhost works when self-hosting locally).
              </p>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="key">API key{provider.needsBaseUrl ? " (optional)" : ""}</Label>
            <Input
              id="key"
              type="password"
              autoComplete="off"
              required={!provider.needsBaseUrl}
              placeholder={provider.keyPlaceholder}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="models">{provider.needsBaseUrl ? "Model ids" : "Extra model ids (optional)"}</Label>
            <Input
              id="models"
              required={provider.needsBaseUrl}
              placeholder={provider.needsBaseUrl ? "llama3.3, qwen2.5-coder:32b" : "comma-separated, e.g. a new model release"}
              value={models}
              onChange={(e) => setModels(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy && <Loader2Icon className="animate-spin" />} Save key
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
