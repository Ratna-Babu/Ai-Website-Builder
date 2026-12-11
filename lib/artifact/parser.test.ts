import { describe, expect, it } from "vitest";
import { applyResponse, ArtifactParser, compactForHistory, plainText, toSegments, type ParserEvent } from "./parser";

const SAMPLE = `Sure! Building a counter.
<forge-artifact title="Counter app">
<forge-file path="src/App.tsx">
export default function App() {
  return <div className="p-4">{1 < 2 ? "a" : "b"}</div>;
}
</forge-file>
<forge-delete path="./src/Old.tsx" />
</forge-artifact>
Done — try clicking the button.`;

function runChunked(text: string, size: number): ParserEvent[] {
  const p = new ArtifactParser();
  const out: ParserEvent[] = [];
  for (let i = 0; i < text.length; i += size) out.push(...p.push(text.slice(i, i + size)));
  out.push(...p.end());
  return out;
}

function summarize(events: ParserEvent[]) {
  let text = "";
  const files: Record<string, string> = {};
  const deltas: Record<string, string> = {};
  const deleted: string[] = [];
  let title = "";
  for (const e of events) {
    if (e.type === "text") text += e.text;
    if (e.type === "file-close") files[e.path] = e.content;
    if (e.type === "file-delta") deltas[e.path] = (deltas[e.path] ?? "") + e.delta;
    if (e.type === "delete") deleted.push(e.path);
    if (e.type === "artifact-open") title = e.title;
  }
  return { text, files, deltas, deleted, title };
}

describe("ArtifactParser", () => {
  it("parses a whole response", () => {
    const s = summarize(runChunked(SAMPLE, SAMPLE.length));
    expect(s.title).toBe("Counter app");
    expect(s.files["src/App.tsx"]).toContain('{1 < 2 ? "a" : "b"}');
    expect(s.files["src/App.tsx"].startsWith("export default")).toBe(true);
    expect(s.deleted).toEqual(["src/Old.tsx"]);
    expect(s.text).toContain("Sure! Building a counter.");
    expect(s.text).toContain("Done — try clicking");
    expect(s.text).not.toContain("forge");
  });

  it("gives identical results for every chunk size (tags split mid-way)", () => {
    const reference = summarize(runChunked(SAMPLE, SAMPLE.length));
    for (const size of [1, 2, 3, 5, 7, 13, 64]) {
      const s = summarize(runChunked(SAMPLE, size));
      expect(s.files).toEqual(reference.files);
      expect(s.deleted).toEqual(reference.deleted);
      expect(s.text).toEqual(reference.text);
      expect(s.title).toEqual(reference.title);
    }
  });

  it("streams deltas that reassemble into the file", () => {
    const s = summarize(runChunked(SAMPLE, 4));
    expect(s.deltas["src/App.tsx"].trim()).toEqual(s.files["src/App.tsx"].trim());
  });

  it("closes an unterminated file at end of stream", () => {
    const s = summarize(runChunked('<forge-artifact title="x"><forge-file path="a.ts">const a = 1;', 3));
    expect(s.files["a.ts"]).toBe("const a = 1;\n");
  });

  it("strips markdown fences inside file tags", () => {
    const s = summarize(runChunked('<forge-file path="a.ts">\n```ts\nconst a = 1;\n```\n</forge-file>', 5));
    expect(s.files["a.ts"]).toBe("const a = 1;\n");
  });

  it("parses errors and meta", () => {
    const meta = encodeURIComponent(JSON.stringify({ messageId: "m1" }));
    const events = runChunked(`hi<forge-error>Bad key</forge-error><forge-meta data="${meta}" />`, 2);
    expect(events).toContainEqual({ type: "error", message: "Bad key" });
    expect(events).toContainEqual({ type: "meta", data: { messageId: "m1" } });
  });

  it("leaves unrelated angle brackets in prose alone", () => {
    const s = summarize(runChunked("Use a <div> and x < y.", 2));
    expect(s.text).toBe("Use a <div> and x < y.");
  });
});

describe("applyResponse", () => {
  it("ignores a file that was cut off mid-stream", () => {
    const r = applyResponse('<forge-artifact title="x"><forge-file path="a.ts">const a = 1;</forge-file><forge-file path="b.ts">const b', { "b.ts": "old" });
    expect(r.files["a.ts"]).toBe("const a = 1;\n");
    expect(r.files["b.ts"]).toBe("old");
    expect(r.changed).toEqual(["a.ts"]);
  });

  it("applies writes and deletes", () => {
    const r = applyResponse(SAMPLE, { "src/Old.tsx": "x", "src/main.tsx": "m" });
    expect(Object.keys(r.files).sort()).toEqual(["src/App.tsx", "src/main.tsx"]);
    expect(r.changed).toEqual(["src/App.tsx"]);
    expect(r.deleted).toEqual(["src/Old.tsx"]);
    expect(r.title).toBe("Counter app");
  });
});

describe("toSegments / compactForHistory", () => {
  it("produces text + artifact segments", () => {
    const segs = toSegments(SAMPLE);
    expect(segs.map((s) => s.type)).toEqual(["text", "artifact", "text"]);
    const art = segs[1] as Extract<(typeof segs)[number], { type: "artifact" }>;
    expect(art.files).toEqual([{ path: "src/App.tsx", done: true }]);
    expect(art.deleted).toEqual(["src/Old.tsx"]);
  });

  it("compacts file bodies", () => {
    const c = compactForHistory(SAMPLE);
    expect(c).not.toContain("className");
    expect(c).toContain('<forge-file path="src/App.tsx">');
  });
});

describe("suggestions", () => {
  const WITH_SUGGESTIONS = `${SAMPLE}
<forge-suggestions>
- Add a dark mode toggle
- 2. Persist the count in localStorage
* Add a reset button
</forge-suggestions>`;

  it("parses suggestions across any chunk size", () => {
    for (const size of [1, 3, 17, 1000]) {
      const events = runChunked(WITH_SUGGESTIONS, size);
      const sug = events.find((e) => e.type === "suggestions");
      expect(sug).toEqual({
        type: "suggestions",
        items: ["Add a dark mode toggle", "Persist the count in localStorage", "Add a reset button"],
      });
      expect(events.filter((e) => e.type === "text").map((e) => (e as { text: string }).text).join("")).not.toContain("dark mode");
    }
  });

  it("exposes a suggestions segment and strips it from history and plain text", () => {
    const segs = toSegments(WITH_SUGGESTIONS);
    expect(segs[segs.length - 1].type).toBe("suggestions");
    expect(compactForHistory(WITH_SUGGESTIONS)).not.toContain("dark mode");
    const plain = plainText(WITH_SUGGESTIONS);
    expect(plain).toContain("Sure! Building a counter.");
    expect(plain).not.toContain("forge-");
    expect(plain).not.toContain("dark mode");
  });

  it("does not apply suggestions as files", () => {
    const r = applyResponse(WITH_SUGGESTIONS, {});
    expect(Object.keys(r.files)).toEqual(["src/App.tsx"]);
  });
});
