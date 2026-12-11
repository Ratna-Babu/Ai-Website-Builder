import { describe, expect, it } from "vitest";

import { diffFileMaps } from "./diff";

describe("diffFileMaps", () => {
  it("classifies added, deleted and modified files and counts lines", () => {
    const before = { "src/App.tsx": "a\nb\nc\n", "src/Old.tsx": "x\n", "vite.config.ts": "1\n" };
    const after = { "src/App.tsx": "a\nB\nc\nd\n", "src/New.tsx": "n1\nn2\n", "vite.config.ts": "2\n" };
    const diffs = diffFileMaps(before, after);
    expect(diffs.map((d) => [d.path, d.status, d.additions, d.deletions])).toEqual([
      ["src/App.tsx", "modified", 2, 1],
      ["src/New.tsx", "added", 2, 0],
      ["src/Old.tsx", "deleted", 0, 1],
    ]);
  });

  it("returns nothing for identical maps", () => {
    expect(diffFileMaps({ a: "1" }, { a: "1" })).toEqual([]);
  });
});
