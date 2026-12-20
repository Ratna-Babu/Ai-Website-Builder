/**
 * Keep Anthropic models from "thinking" silently for minutes before a build.
 *
 * Claude 5 models default to adaptive thinking. On a big brief that can mean
 * several minutes of keep-alive pings and no output, which looks like a hung
 * provider (and trips the first-response timeout in fallback.ts). Each model
 * family spells "don't think much" differently, so map them explicitly.
 * Unknown models get no overrides.
 */
export type ThinkingOptions = { anthropic: { [key: string]: string | { [key: string]: string } } };

export function buildThinkingOptions(ref: string): ThinkingOptions | undefined {
  const idx = ref.indexOf(":");
  if (idx < 0 || ref.slice(0, idx) !== "anthropic") return undefined;
  const id = ref.slice(idx + 1);

  if (id.startsWith("claude-sonnet-5")) return { anthropic: { thinking: { type: "between_tools" } } };
  if (id.startsWith("claude-haiku-5")) return { anthropic: { thinking: { type: "disabled" } } };
  if (id.startsWith("claude-opus-5") || id.startsWith("claude-fable-5")) {
    return { anthropic: { thinking: { type: "adaptive" }, effort: "low" } };
  }
  return undefined;
}
