import { describe, expect, it } from "vitest";

import { buildThinkingOptions } from "./thinking";

describe("buildThinkingOptions", () => {
  it("turns thinking off between steps on Sonnet 5", () => {
    expect(buildThinkingOptions("anthropic:claude-sonnet-5-5")).toEqual({ anthropic: { thinking: { type: "between_tools" } } });
  });
  it("disables thinking on Haiku 5", () => {
    expect(buildThinkingOptions("anthropic:claude-haiku-5-5")).toEqual({ anthropic: { thinking: { type: "disabled" } } });
  });
  it("uses low-effort adaptive thinking on Opus and Fable", () => {
    for (const id of ["claude-opus-5-5", "claude-fable-5-2"]) {
      expect(buildThinkingOptions(`anthropic:${id}`)).toEqual({ anthropic: { thinking: { type: "adaptive" }, effort: "low" } });
    }
  });
  it("leaves other models and providers alone", () => {
    expect(buildThinkingOptions("anthropic:claude-sonnet-4-6")).toBeUndefined();
    expect(buildThinkingOptions("openai:gpt-6.2-sol")).toBeUndefined();
    expect(buildThinkingOptions("openrouter:anthropic/claude-sonnet-5.5")).toBeUndefined();
    expect(buildThinkingOptions("garbage")).toBeUndefined();
  });
});
