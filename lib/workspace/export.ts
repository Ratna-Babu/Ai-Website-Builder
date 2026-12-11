"use client";

import type { FileMap } from "@/lib/types";

export async function downloadZip(title: string, files: FileMap) {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  for (const [path, content] of Object.entries(files)) zip.file(path, content);
  if (!files["README.md"]) {
    zip.file(
      "README.md",
      `# ${title}\n\nGenerated with Forgely.\n\n## Run locally\n\n\`\`\`bash\nnpm install\nnpm run dev\n\`\`\`\n\nBuild for production with \`npm run build\` (output in \`dist/\`).\n`,
    );
  }
  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project"}.zip`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
