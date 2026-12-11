import type { FileMap } from "@/lib/types";
import { MANAGED_FILES } from "@/lib/template/files";

const SKIP = [/^node_modules\//, /package-lock\.json$/, /pnpm-lock\.yaml$/, /yarn\.lock$/, /^dist\//, /\.(png|jpe?g|gif|webp|ico|woff2?|ttf|mp4)$/i];

/** ~4 chars per token. 140k chars ≈ 35k tokens of project context. */
export const DEFAULT_CONTEXT_BUDGET = 140_000;

/**
 * Render the project files for the model. Includes as many full files as fit
 * in the budget, prioritising files mentioned in the prompt, then core files,
 * then smaller files. Files that do not fit are listed by path only.
 */
export function buildProjectContext(files: FileMap, prompt = "", budget = DEFAULT_CONTEXT_BUDGET): string {
  const paths = Object.keys(files)
    .filter((p) => !SKIP.some((r) => r.test(p)) && !MANAGED_FILES.includes(p))
    .sort();
  if (paths.length === 0) return "<project_files>\n(empty project)\n</project_files>";

  const lowerPrompt = prompt.toLowerCase();
  const score = (p: string) => {
    const base = p.split("/").pop()!.replace(/\.\w+$/, "").toLowerCase();
    let s = 0;
    if (lowerPrompt.includes(p.toLowerCase()) || (base.length > 3 && lowerPrompt.includes(base))) s += 100;
    if (p === "package.json" || p === "src/App.tsx" || p === "src/main.tsx" || p === "src/index.css") s += 50;
    s -= files[p].length / 10_000;
    return s;
  };

  const ordered = [...paths].sort((a, b) => score(b) - score(a));
  const included = new Set<string>();
  let used = 0;
  for (const p of ordered) {
    const size = files[p].length + p.length + 40;
    if (used + size > budget) continue;
    included.add(p);
    used += size;
  }

  const tree = paths.map((p) => `- ${p}${included.has(p) ? "" : "  (content omitted — ask or rewrite fully if you change it)"}`).join("\n");
  const bodies = paths
    .filter((p) => included.has(p))
    .map((p) => `<file path="${p}">\n${files[p]}\n</file>`)
    .join("\n\n");

  return `<project_files>\nFile tree:\n${tree}\n\n${bodies}\n</project_files>`;
}
