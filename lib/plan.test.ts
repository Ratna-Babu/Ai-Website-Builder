import { describe, expect, it } from "vitest";

import { cleanPlan, planTitle } from "@/lib/plan";

describe("plan helpers", () => {
  it("strips fences and protocol tags models add anyway", () => {
    const raw = "```markdown\n# Bloom Studio\nA florist site.\n<forge-suggestions>\n- Build this plan\n</forge-suggestions>\n```";
    expect(cleanPlan(raw)).toBe("# Bloom Studio\nA florist site.\n");
  });

  it("reads the project name from the first heading", () => {
    expect(planTitle("# **Bloom** Studio\n\n## Pages & layout")).toBe("Bloom Studio");
    expect(planTitle("No heading here")).toBeNull();
  });
});
