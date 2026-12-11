import type { LanguageModel } from "ai";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/ai/provider", () => ({
  resolveModel: async (_user: string, ref: string) => ({ model: ref as unknown as LanguageModel }),
}));

import { streamWithFallback } from "./fallback";

type P = { type: string; text?: string; error?: unknown };
const overloaded = { type: "error", error: { statusCode: 503, message: "This model is currently experiencing high demand." } };
const badKey = { type: "error", error: { statusCode: 400, message: "API key not valid" } };
const text = (t: string) => ({ type: "text-delta", text: t });

async function run(script: Record<string, P[] | "hang">, ref = "google:gemini-flash-latest", firstResponseMs?: number) {
  const calls: string[] = [];
  const out: P[] = [];
  const gen = streamWithFallback<P>({
    userId: "u",
    primary: { ref, model: ref as unknown as LanguageModel },
    signal: new AbortController().signal,
    firstResponseMs,
    start: (_m, r, signal) => {
      calls.push(r);
      const parts = script[r] ?? [text("ok")];
      return {
        stream: (async function* () {
          if (parts === "hang") {
            await new Promise((resolve) => signal.addEventListener("abort", resolve));
            yield { type: "abort" };
            return;
          }
          yield { type: "start" };
          yield* parts;
          yield { type: "finish" };
        })(),
      };
    },
  });
  for await (const p of gen) out.push(p as P);
  return { calls, out, types: out.map((p) => p.type) };
}

describe("streamWithFallback", () => {
  it("passes a healthy stream straight through", async () => {
    const r = await run({ "google:gemini-flash-latest": [text("hi")] });
    expect(r.calls).toEqual(["google:gemini-flash-latest"]);
    expect(r.types).toEqual(["start", "text-delta", "finish"]);
  });

  it("switches to a backup model when the chosen one is overloaded", async () => {
    const r = await run({ "google:gemini-flash-latest": [overloaded], "google:gemini-flash-lite-latest": [text("from lite")] });
    expect(r.calls).toEqual(["google:gemini-flash-latest", "google:gemini-flash-lite-latest"]);
    expect(r.out.find((p) => p.type === "fallback")).toMatchObject({ from: "google:gemini-flash-latest", to: "google:gemini-flash-lite-latest" });
    expect(r.out.filter((p) => p.type === "text-delta").map((p) => p.text)).toEqual(["from lite"]);
    expect(r.types).not.toContain("error");
  });

  it("reports the original error, naming the backups, when everything fails", async () => {
    const r = await run({
      "google:gemini-flash-latest": [overloaded],
      "google:gemini-flash-lite-latest": [overloaded],
      "google:gemini-3.8-flash": [overloaded],
    });
    expect(r.calls).toHaveLength(3);
    const err = r.out.at(-1)!;
    expect(err.type).toBe("error");
    expect((err.error as Error).message).toMatch(/overloaded.*Also tried Gemini Flash-Lite \(latest\) and Gemini 3\.8 Flash/);
  });

  it("doesn't switch for errors another model can't fix (bad key)", async () => {
    const r = await run({ "google:gemini-flash-latest": [badKey] });
    expect(r.calls).toEqual(["google:gemini-flash-latest"]);
    expect(r.out.at(-1)).toMatchObject({ type: "error", error: { code: "invalid_key" } });
  });

  it("never switches once text has been written", async () => {
    const r = await run({ "google:gemini-flash-latest": [text("half"), overloaded] });
    expect(r.calls).toHaveLength(1);
    expect(r.types).toEqual(["start", "text-delta", "error", "finish"]);
  });

  it("gives up on a model that never answers and tries the next", async () => {
    const r = await run({ "google:gemini-flash-latest": "hang", "google:gemini-flash-lite-latest": [text("lite")] }, undefined, 30);
    expect(r.calls).toEqual(["google:gemini-flash-latest", "google:gemini-flash-lite-latest"]);
    expect(r.types).not.toContain("abort");
    expect(r.out.find((p) => p.type === "fallback")).toMatchObject({ reason: { code: "timeout" } });
  });

  it("has no backups for custom endpoints", async () => {
    const r = await run({ "custom:my-model": [overloaded] }, "custom:my-model");
    expect(r.calls).toEqual(["custom:my-model"]);
  });
});
