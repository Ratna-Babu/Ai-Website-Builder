import { describe, expect, it } from "vitest";

import { TEMPLATE_FILES } from "@/lib/template/files";
import { editClasses, readText } from "@/lib/visual-edit/ast-edit";
import { GROUP_PATTERNS } from "@/lib/visual-edit/tailwind";

// Locations below were captured from the real Vite dev server running the template
// (builder.tagger.js output: src/App.tsx:5:8 for the <h1>), so this guards the
// tagger ↔ AST editor contract.
describe("tagger ↔ ast-edit contract", () => {
  const app = TEMPLATE_FILES["src/App.tsx"];

  it("resolves the live h1 location", () => {
    expect(readText(app, { line: 5, column: 8 })).toBe("Your app will appear here");
    const { code } = editClasses(app, { line: 5, column: 8 }, (c) => GROUP_PATTERNS.fontSize.test(c), ["text-6xl"]);
    expect(code).toContain('<h1 className="font-semibold tracking-tight text-6xl">');
  });
});
