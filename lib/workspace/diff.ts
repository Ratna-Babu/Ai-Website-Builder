import { structuredPatch } from "diff";

import { MANAGED_FILES } from "@/lib/template/files";
import type { FileMap } from "@/lib/types";

export type FileDiff = {
  path: string;
  status: "added" | "deleted" | "modified";
  additions: number;
  deletions: number;
  hunks: ReturnType<typeof structuredPatch>["hunks"];
};

/** Line-level diff of two file maps, ignoring builder-managed files. */
export function diffFileMaps(before: FileMap, after: FileMap): FileDiff[] {
  const paths = new Set([...Object.keys(before), ...Object.keys(after)]);
  const out: FileDiff[] = [];
  for (const path of [...paths].sort()) {
    if (MANAGED_FILES.includes(path)) continue;
    const a = before[path];
    const b = after[path];
    if (a === b) continue;
    const patch = structuredPatch(path, path, a ?? "", b ?? "", "", "", { context: 3 });
    let additions = 0;
    let deletions = 0;
    for (const h of patch.hunks)
      for (const l of h.lines) {
        if (l.startsWith("+")) additions++;
        else if (l.startsWith("-")) deletions++;
      }
    out.push({ path, status: a === undefined ? "added" : b === undefined ? "deleted" : "modified", additions, deletions, hunks: patch.hunks });
  }
  return out;
}
