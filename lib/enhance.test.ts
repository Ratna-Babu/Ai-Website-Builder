import { describe, expect, it } from "vitest";

import { cleanEnhanced } from "./enhance";

describe("cleanEnhanced", () => {
  it("strips preambles, fences and bold markers", () => {
    expect(cleanEnhanced("Here's the sharpened brief:\n\nWhat: a bakery site")).toBe("What: a bakery site");
    expect(cleanEnhanced("```text\nWhat: a **bold** idea\n```")).toBe("What: a bold idea");
    expect(cleanEnhanced("<rough_request>\nMake the hero taller")).toBe("Make the hero taller");
  });

  it("leaves normal briefs alone", () => {
    const brief = "What: a habit tracker.\nPages & sections:\n1. Today — 5 habits";
    expect(cleanEnhanced(brief)).toBe(brief);
  });
});
