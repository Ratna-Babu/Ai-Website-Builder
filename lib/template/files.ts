import type { FileMap } from "@/lib/types";

/**
 * Starter project mounted into every new WebContainer.
 * Vite 5 + React + TypeScript + Tailwind 3 — chosen because every piece is
 * pure JS / wasm and runs reliably inside WebContainers.
 *
 * `builder.tagger.js` + `vite.config.ts` are managed by the builder: they add
 * `data-vb-loc="file:line:col"` attributes to JSX in dev mode, which powers
 * the visual editor. They are inert in production builds.
 */

export const MANAGED_FILES = ["vite.config.ts", "builder.tagger.js"];

const packageJson = {
  name: "forgely-app",
  private: true,
  version: "0.0.0",
  type: "module",
  scripts: {
    dev: "vite",
    build: "vite build",
    preview: "vite preview",
  },
  dependencies: {
    clsx: "^2.1.1",
    "lucide-react": "^0.460.0",
    react: "^18.3.1",
    "react-dom": "^18.3.1",
  },
  devDependencies: {
    "@types/react": "^18.3.12",
    "@types/react-dom": "^18.3.1",
    "@vitejs/plugin-react": "^4.3.4",
    autoprefixer: "^10.4.20",
    postcss: "^8.4.49",
    tailwindcss: "^3.4.17",
    typescript: "^5.6.3",
    vite: "^5.4.11",
  },
};

export const TAGGER_SOURCE = `// Managed by the builder — powers visual editing. Do not edit.
// Adds data-vb-loc="<file>:<line>:<column>" to host JSX elements in dev mode.
import path from "node:path";

export default function vbTagger({ types: t }) {
  return {
    name: "vb-tagger",
    visitor: {
      JSXOpeningElement(p, state) {
        const node = p.node;
        if (!node.loc || node.name.type !== "JSXIdentifier") return;
        const tag = node.name.name;
        if (!/^[a-z]/.test(tag)) return; // host elements only (div, button, ...)
        if (node.attributes.some((a) => a.type === "JSXAttribute" && a.name && a.name.name === "data-vb-loc")) return;
        const filename = state.filename || state.file?.opts?.filename;
        if (!filename || filename.includes("node_modules")) return;
        const rel = path.relative(process.cwd(), filename).split(path.sep).join("/");
        node.attributes.push(
          t.jsxAttribute(t.jsxIdentifier("data-vb-loc"), t.stringLiteral(rel + ":" + node.loc.start.line + ":" + node.loc.start.column)),
        );
      },
    },
  };
}
`;

export const VITE_CONFIG = `// Managed by the builder. Do not edit.
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import vbTagger from "./builder.tagger.js";

export default defineConfig(({ command }) => ({
  plugins: [
    react({ babel: { plugins: command === "serve" ? [vbTagger] : [] } }),
  ],
  server: { host: true },
}));
`;

export const TEMPLATE_FILES: FileMap = {
  "package.json": JSON.stringify(packageJson, null, 2) + "\n",
  "index.html": `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>My App</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`,
  "vite.config.ts": VITE_CONFIG,
  "builder.tagger.js": TAGGER_SOURCE,
  "tailwind.config.js": `/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: { extend: {} },
  plugins: [],
};
`,
  "postcss.config.js": `export default {
  plugins: { tailwindcss: {}, autoprefixer: {} },
};
`,
  "tsconfig.json": JSON.stringify(
    {
      compilerOptions: {
        target: "ES2020",
        lib: ["ES2020", "DOM", "DOM.Iterable"],
        module: "ESNext",
        moduleResolution: "bundler",
        jsx: "react-jsx",
        strict: true,
        skipLibCheck: true,
        noEmit: true,
        isolatedModules: true,
        allowImportingTsExtensions: true,
      },
      include: ["src"],
    },
    null,
    2,
  ) + "\n",
  "src/main.tsx": `import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
`,
  "src/index.css": `@tailwind base;
@tailwind components;
@tailwind utilities;
`,
  "src/App.tsx": `export default function App() {
  return (
    <main className="min-h-screen grid place-items-center bg-slate-950 text-slate-100">
      <div className="text-center space-y-3">
        <h1 className="text-4xl font-semibold tracking-tight">Your app will appear here</h1>
        <p className="text-slate-400">It updates live as the code is written.</p>
      </div>
    </main>
  );
}
`,
  ".gitignore": "node_modules\ndist\n",
};

/** True while `src/App.tsx` is still the starter placeholder (current or older template). */
export function isStarterApp(src: string | undefined): boolean {
  if (src === undefined || src === TEMPLATE_FILES["src/App.tsx"]) return true;
  return src.length < 800 && /Ready to build|Your app will appear here/.test(src);
}

/** Ensure the managed files exist with the right content (AI or users may have removed them). */
export function withManagedFiles(files: FileMap): FileMap {
  return { ...files, "vite.config.ts": VITE_CONFIG, "builder.tagger.js": TAGGER_SOURCE };
}
