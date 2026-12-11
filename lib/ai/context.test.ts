import { describe, expect, it } from "vitest";
import { buildProjectContext } from "./context";

describe("buildProjectContext", () => {
  it("includes files and skips managed / lock files", () => {
    const ctx = buildProjectContext({ "src/App.tsx": "app", "vite.config.ts": "cfg", "package-lock.json": "{}" });
    expect(ctx).toContain('<file path="src/App.tsx">');
    expect(ctx).not.toContain("vite.config.ts");
    expect(ctx).not.toContain("package-lock.json");
  });

  it("respects the budget and prefers mentioned files", () => {
    const big = "x".repeat(1000);
    const files = { "src/A.tsx": big, "src/B.tsx": big, "src/Hero.tsx": big };
    const ctx = buildProjectContext(files, "make the hero bigger", 1200);
    expect(ctx).toContain('<file path="src/Hero.tsx">');
    expect(ctx).not.toContain('<file path="src/A.tsx">');
    expect(ctx).toContain("- src/A.tsx  (content omitted");
  });
});
