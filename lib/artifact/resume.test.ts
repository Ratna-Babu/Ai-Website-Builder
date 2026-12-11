import { describe, expect, it } from "vitest";

import { applyResponse, ArtifactParser, compactForHistory, fileProgress, RESUME_MARK, toSegments, type ParserEvent } from "./parser";

/** A reply cut off mid-file, then resumed by the server in a second attempt. */
const first =
  'Building it.\n<forge-artifact title="Site">\n<forge-file path="src/A.tsx">export const A = 1;\n</forge-file>\n<forge-file path="src/B.tsx">export const B = (half';
const second =
  'Picking up.\n<forge-artifact title="Site (cont.)">\n<forge-file path="src/B.tsx">export const B = 2;\n</forge-file>\n<forge-file path="src/C.tsx">export const C = 3;\n</forge-file>\n</forge-artifact>\nDone.';
const resumed = first + RESUME_MARK + second;

/** Feed text to a parser in tiny chunks, like a network stream. */
function stream(text: string, size = 7): ParserEvent[] {
  const p = new ArtifactParser();
  const events: ParserEvent[] = [];
  for (let i = 0; i < text.length; i += size) events.push(...p.push(text.slice(i, i + size)));
  return [...events, ...p.end()];
}

describe("resume marker", () => {
  it("discards the cut-off file and closes the artifact, even across chunk boundaries", () => {
    for (const size of [1, 3, 7, 50, 10_000]) {
      const closes = stream(resumed, size).filter((e) => e.type === "file-close");
      expect(closes.map((e) => [e.path, Boolean(e.partial)])).toEqual([
        ["src/A.tsx", false],
        ["src/B.tsx", true],
        ["src/B.tsx", false],
        ["src/C.tsx", false],
      ]);
      expect(stream(resumed, size).filter((e) => e.type === "artifact-open")).toHaveLength(2);
    }
  });

  it("never lets the marker leak into file content or text", () => {
    for (const e of stream(resumed, 4)) {
      if (e.type === "file-delta") expect(e.delta).not.toContain("forge-resume");
      if (e.type === "text") expect(e.text).not.toContain("forge-resume");
    }
  });

  it("saves only complete files: the resumed version of the cut-off one wins", () => {
    const r = applyResponse(resumed, { "src/Old.tsx": "old\n" });
    expect(r.files["src/A.tsx"]).toBe("export const A = 1;\n");
    expect(r.files["src/B.tsx"]).toBe("export const B = 2;\n");
    expect(r.files["src/C.tsx"]).toBe("export const C = 3;\n");
    expect(r.changed.sort()).toEqual(["src/A.tsx", "src/B.tsx", "src/C.tsx"]);
  });

  it("reports progress so the model knows what's left", () => {
    expect(fileProgress(first)).toEqual({ completed: ["src/A.tsx"], partial: "src/B.tsx" });
    expect(fileProgress(resumed)).toEqual({ completed: ["src/A.tsx", "src/B.tsx", "src/C.tsx"], partial: null });
  });

  it("drops the cut-off file from history but keeps the finished ones", () => {
    const h = compactForHistory(resumed);
    expect(h).not.toContain("forge-resume");
    expect(h).not.toContain("(half");
    expect(h.match(/<forge-file path="src\/B\.tsx">/g)).toHaveLength(1);
    expect(h).toContain('<forge-file path="src/A.tsx">');
    expect(h).toContain('<forge-file path="src/C.tsx">');
  });

  it("doesn't list the discarded file as written in the chat", () => {
    const artifacts = toSegments(resumed).filter((s) => s.type === "artifact");
    expect(artifacts.map((a) => a.files.map((f) => `${f.path}:${f.done}`))).toEqual([["src/A.tsx:true"], ["src/B.tsx:true", "src/C.tsx:true"]]);
  });

  it("is harmless when the cut happened between files", () => {
    const between = 'x\n<forge-artifact title="S">\n<forge-file path="a.ts">a\n</forge-file>\n' + RESUME_MARK + '<forge-artifact title="S2">\n<forge-file path="b.ts">b\n</forge-file>\n</forge-artifact>';
    expect(Object.keys(applyResponse(between, {}).files).sort()).toEqual(["a.ts", "b.ts"]);
  });
});
