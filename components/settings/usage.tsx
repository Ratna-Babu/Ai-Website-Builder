"use client";

import { format, startOfDay, subDays } from "date-fns";
import { Loader2Icon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { getModelInfo, parseModelRef, PROVIDER_MAP } from "@/lib/ai/registry";
import { createClient } from "@/lib/supabase/client";
import type { Usage } from "@/lib/types";
import { cn } from "@/lib/utils";

type Row = { model: string | null; usage: Usage | null; created_at: string };

const DAYS = 30;

function compact(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k`;
  return String(n);
}

function modelLabel(ref: string) {
  const info = getModelInfo(ref);
  const parsed = parseModelRef(ref);
  return {
    name: info?.label ?? parsed?.modelId ?? ref,
    provider: parsed ? (PROVIDER_MAP[parsed.provider]?.name ?? parsed.provider) : "",
  };
}

/** Token usage over the last 30 days, from the assistant messages the user owns (RLS). */
export function UsageSettings() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const since = startOfDay(subDays(new Date(), DAYS - 1)).toISOString();
    createClient()
      .from("messages")
      .select("model, usage, created_at")
      .eq("role", "assistant")
      .gte("created_at", since)
      .order("created_at", { ascending: true })
      .limit(5000)
      .then(({ data, error }) => {
        if (error) setError(error.message);
        else setRows((data as Row[]) ?? []);
      });
  }, []);

  const stats = useMemo(() => {
    if (!rows) return null;
    const days = Array.from({ length: DAYS }, (_, i) => {
      const d = startOfDay(subDays(new Date(), DAYS - 1 - i));
      return { key: format(d, "yyyy-MM-dd"), date: d, input: 0, output: 0, requests: 0 };
    });
    const byDay = new Map(days.map((d) => [d.key, d]));
    const byModel = new Map<string, { requests: number; input: number; output: number }>();
    let input = 0;
    let output = 0;
    for (const r of rows) {
      const i = r.usage?.inputTokens ?? 0;
      const o = r.usage?.outputTokens ?? 0;
      input += i;
      output += o;
      const day = byDay.get(format(new Date(r.created_at), "yyyy-MM-dd"));
      if (day) {
        day.input += i;
        day.output += o;
        day.requests += 1;
      }
      const m = byModel.get(r.model ?? "unknown") ?? { requests: 0, input: 0, output: 0 };
      m.requests += 1;
      m.input += i;
      m.output += o;
      byModel.set(r.model ?? "unknown", m);
    }
    const models = [...byModel.entries()]
      .map(([ref, v]) => ({ ref, ...v, total: v.input + v.output }))
      .sort((a, b) => b.total - a.total);
    return { days, models, requests: rows.length, input, output };
  }, [rows]);

  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (!stats)
    return (
      <div className="grid h-40 place-items-center">
        <Loader2Icon className="size-4 animate-spin text-muted-foreground" />
      </div>
    );

  const max = Math.max(1, ...stats.days.map((d) => d.input + d.output));
  const totalTokens = stats.input + stats.output;

  return (
    <div className="space-y-8">
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile label="Requests" value={stats.requests.toLocaleString()} note="AI replies, last 30 days" />
        <StatTile label="Input tokens" value={compact(stats.input)} note="prompts + project context" />
        <StatTile label="Output tokens" value={compact(stats.output)} note="code and replies written" />
      </div>

      <section className="rounded-2xl border bg-card p-5">
        <div className="flex items-baseline justify-between">
          <h3 className="text-sm font-medium">Tokens per day</h3>
          <span className="label-mono">input + output · {DAYS} days</span>
        </div>
        {totalTokens === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">No usage yet — build something and it shows up here.</p>
        ) : (
          <div className="mt-5">
            <div className="relative h-36 sm:ml-10" role="img" aria-label={`Daily token usage over ${DAYS} days, peaking at ${compact(max)} tokens`}>
              {/* recessive gridlines at 0, 50%, 100% of the peak */}
              {[0, 0.5, 1].map((f) => (
                <div key={f} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-border/70" style={{ bottom: `${f * 100}%` }}>
                  <span className="absolute -top-2 right-full mr-2 hidden font-mono text-[10px] text-muted-foreground sm:block">{compact(Math.round(max * f))}</span>
                </div>
              ))}
              <div className="absolute inset-0 flex items-end gap-[2px]">
                {stats.days.map((d) => {
                  const total = d.input + d.output;
                  return (
                    <div key={d.key} className="group relative flex h-full flex-1 items-end">
                      <div
                        className={cn("w-full rounded-t-[4px] bg-brand transition-opacity group-hover:opacity-80", total === 0 && "bg-transparent")}
                        style={{ height: total ? `max(2px, ${(total / max) * 100}%)` : 0 }}
                      />
                      <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden w-max -translate-x-1/2 rounded-lg border bg-popover px-2.5 py-1.5 text-[11px] shadow-lg group-hover:block">
                        <div className="font-medium">{format(d.date, "EEE, MMM d")}</div>
                        <div className="font-mono text-muted-foreground">
                          {compact(d.input)} in · {compact(d.output)} out · {d.requests} req
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="mt-2 flex justify-between font-mono text-[10px] text-muted-foreground sm:ml-10">
              <span>{format(stats.days[0].date, "MMM d")}</span>
              <span>{format(stats.days[Math.floor(DAYS / 2)].date, "MMM d")}</span>
              <span>today</span>
            </div>
          </div>
        )}
      </section>

      {stats.models.length > 0 && (
        <section className="overflow-hidden rounded-2xl border bg-card">
          <table className="w-full text-sm">
            <caption className="sr-only">Usage by model, last 30 days</caption>
            <thead>
              <tr className="border-b bg-surface text-left">
                <th className="label-mono px-4 py-2.5 font-normal">Model</th>
                <th className="label-mono px-4 py-2.5 text-right font-normal">Requests</th>
                <th className="label-mono hidden px-4 py-2.5 text-right font-normal sm:table-cell">In</th>
                <th className="label-mono hidden px-4 py-2.5 text-right font-normal sm:table-cell">Out</th>
                <th className="label-mono w-[30%] px-4 py-2.5 font-normal">Share of tokens</th>
              </tr>
            </thead>
            <tbody>
              {stats.models.map((m) => {
                const { name, provider } = modelLabel(m.ref);
                const share = totalTokens ? m.total / totalTokens : 0;
                return (
                  <tr key={m.ref} className="border-b last:border-0">
                    <td className="px-4 py-3">
                      <div className="font-medium">{name}</div>
                      <div className="text-xs text-muted-foreground">{provider}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{m.requests}</td>
                    <td className="hidden px-4 py-3 text-right font-mono text-xs tabular-nums sm:table-cell">{compact(m.input)}</td>
                    <td className="hidden px-4 py-3 text-right font-mono text-xs tabular-nums sm:table-cell">{compact(m.output)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-brand" style={{ width: `${Math.max(share * 100, 1)}%` }} />
                        </div>
                        <span className="w-10 text-right font-mono text-xs tabular-nums">{Math.round(share * 100)}%</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      <p className="text-xs text-muted-foreground">
        Counts come from the token usage each provider reports. Billing happens on your provider account — check their dashboard for exact costs.
      </p>
    </div>
  );
}

function StatTile({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <div className="label-mono">{label}</div>
      <div className="font-display mt-1 text-4xl leading-none tabular-nums">{value}</div>
      <div className="mt-2 text-xs text-muted-foreground">{note}</div>
    </div>
  );
}
