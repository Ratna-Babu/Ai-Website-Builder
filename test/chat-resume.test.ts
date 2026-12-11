/**
 * The chat route end to end with a fake model and a fake database: a reply
 * that the provider cuts off mid-file is picked back up automatically.
 */
import type { LanguageModelV4StreamPart } from "@ai-sdk/provider";
import { convertArrayToReadableStream, MockLanguageModelV4 } from "ai/test";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RESUME_MARK } from "@/lib/artifact/parser";

// ── fake model: each doStream call plays the next script ──────────────
const scripts: LanguageModelV4StreamPart[][] = [];
const prompts: string[] = [];
const usage = { inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 20, text: 20, reasoning: 0 } };
const textParts = (text: string): LanguageModelV4StreamPart[] => [
  { type: "text-start", id: "t" },
  ...text.match(/[\s\S]{1,9}/g)!.map((delta) => ({ type: "text-delta" as const, id: "t", delta })),
];
const finish = (unified: "stop" | "length"): LanguageModelV4StreamPart => ({ type: "finish", usage, finishReason: { unified, raw: undefined } });
const overloaded: LanguageModelV4StreamPart = { type: "error", error: { statusCode: 503, message: "This model is currently experiencing high demand." } };

const model = new MockLanguageModelV4({
  provider: "google",
  modelId: "gemini-flash-latest",
  doStream: async (opts) => {
    prompts.push(JSON.stringify(opts.prompt));
    const parts = scripts.shift() ?? [...textParts("ok"), finish("stop")];
    return { stream: convertArrayToReadableStream<LanguageModelV4StreamPart>([{ type: "stream-start", warnings: [] }, ...parts]) };
  },
});

vi.mock("@/lib/ai/provider", () => ({
  MissingKeyError: class extends Error {},
  resolveModel: async () => ({ model, keySource: "own", provider: "google", modelId: "gemini-flash-latest" }),
}));
vi.mock("@/lib/rate-limit", () => ({ enforceRateLimit: async () => null }));

// ── fake database ─────────────────────────────────────────────────────
type Write = { table: string; op: "insert" | "update"; row: Record<string, unknown> };
let writes: Write[] = [];
const project = { id: "11111111-1111-4111-8111-111111111111", title: "My app", files: { "src/App.tsx": "export default function App() { return null }\n" }, instructions: null };

function table(name: string) {
  let op: "select" | "insert" | "update" = "select";
  const result = () => {
    if (name === "projects" && op === "select") return { data: project, error: null };
    if (name === "messages" && op === "select") return { data: [], error: null };
    return { data: { id: `${name}-${writes.length}`, label: "x", created_at: "now", message_id: null }, error: null };
  };
  const q: Record<string, unknown> = {
    insert: (row: Record<string, unknown>) => ((op = "insert"), writes.push({ table: name, op, row }), q),
    update: (row: Record<string, unknown>) => ((op = "update"), writes.push({ table: name, op, row }), q),
    then: (ok: (v: unknown) => unknown, err?: (e: unknown) => unknown) => Promise.resolve(result()).then(ok, err),
    maybeSingle: async () => result(),
    single: async () => result(),
  };
  for (const m of ["select", "eq", "neq", "order", "limit", "not", "in"]) q[m] = () => q;
  return q;
}
const supabase = { from: table, storage: { from: () => ({ createSignedUrl: async () => ({ data: null }) }) } };

vi.mock("@/lib/api", async (orig) => ({
  ...(await orig<typeof import("@/lib/api")>()),
  requireUser: async () => ({ supabase, user: { id: "user-1" } }),
}));

const { POST } = await import("@/app/api/chat/route");

async function send() {
  const req = new Request("http://test/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ projectId: project.id, prompt: "Build a site", model: "google:gemini-flash-latest" }),
  });
  const res = await POST(req);
  const body = await res.text();
  const assistant = writes.find((w) => w.table === "messages" && w.op === "insert" && w.row.role === "assistant")!.row;
  const saved = writes.find((w) => w.table === "projects" && w.op === "update" && w.row.files)?.row.files as Record<string, string> | undefined;
  return { body, assistant, saved };
}

const FIRST =
  'Here we go.\n<forge-artifact title="Site">\n<forge-file path="src/A.tsx">export const A = 1;\n</forge-file>\n<forge-file path="src/B.tsx">export const B = (cut';
const SECOND =
  'Continuing.\n<forge-artifact title="Site, continued">\n<forge-file path="src/B.tsx">export const B = 2;\n</forge-file>\n<forge-file path="src/App.tsx">export default function App() { return <A /> }\n</forge-file>\n</forge-artifact>\n<forge-suggestions>\n- Add a footer\n</forge-suggestions>';

beforeEach(() => {
  writes = [];
  scripts.length = 0;
  prompts.length = 0;
});

describe("chat route: cut-off replies", () => {
  it("resumes after the provider drops the stream mid-file, and saves a complete project", async () => {
    scripts.push([...textParts(FIRST), overloaded], [...textParts(SECOND), finish("stop")]);
    const { body, assistant, saved } = await send();

    expect(body).toContain(RESUME_MARK);
    expect(body).not.toContain("forge-error");
    expect(assistant.status).toBe("complete");
    expect(saved).toMatchObject({
      "src/A.tsx": "export const A = 1;\n",
      "src/B.tsx": "export const B = 2;\n",
      "src/App.tsx": "export default function App() { return <A /> }\n",
    });

    // The resume request told the model what was done and what was lost.
    const resumePrompt = prompts[1];
    expect(resumePrompt).toContain("connection problem");
    expect(resumePrompt).toContain("src/A.tsx");
    expect(resumePrompt).toContain("src/B.tsx was cut off part-way");
    // …and its project context already contains the finished file.
    expect(resumePrompt).toContain("export const A = 1;");
  });

  it("resumes when the reply hits the output limit mid-file", async () => {
    scripts.push([...textParts(FIRST), finish("length")], [...textParts(SECOND), finish("stop")]);
    const { body, assistant, saved } = await send();
    expect(body).toContain(RESUME_MARK);
    expect(prompts[1]).toContain("output limit");
    expect(assistant.status).toBe("complete");
    expect(saved?.["src/B.tsx"]).toBe("export const B = 2;\n");
  });

  it("gives up after two resumes and reports the error, keeping the finished files", async () => {
    scripts.push([...textParts(FIRST), overloaded], [...textParts("Again.\n"), overloaded], [...textParts("And again.\n"), overloaded]);
    const { body, assistant, saved } = await send();
    expect(prompts).toHaveLength(3);
    expect(body).toContain('<forge-error code="overloaded">');
    expect(assistant.status).toBe("error");
    expect(saved?.["src/A.tsx"]).toBe("export const A = 1;\n");
    expect(saved?.["src/B.tsx"]).toBeUndefined();
  });

  it("leaves a normal reply alone", async () => {
    scripts.push([...textParts(SECOND), finish("stop")]);
    const { body, assistant } = await send();
    expect(prompts).toHaveLength(1);
    expect(body).not.toContain(RESUME_MARK);
    expect(assistant.status).toBe("complete");
  });
});
