import type { NextConfig } from "next";

import { checkEnv, formatEnvProblems } from "./lib/env";

// On Vercel, fail the build early (with names, never values) instead of
// shipping a deployment that errors on every request.
const envProblems = checkEnv().filter((p) => p.required);
if (envProblems.length && process.env.VERCEL) {
  throw new Error(
    `Missing or invalid environment variables:\n${formatEnvProblems(envProblems)}\n` +
      "Add them in Vercel → Project → Settings → Environment Variables, then redeploy.",
  );
}

/**
 * WebContainers need a cross-origin isolated page (SharedArrayBuffer).
 * We only isolate the routes that boot a WebContainer so the rest of the app
 * (OAuth redirects, avatars, marketing pages) is unaffected.
 */
const isolationHeaders = [
  { key: "Cross-Origin-Embedder-Policy", value: "credentialless" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

/** Sensible defaults for every response. */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Forgely's own pages may only be framed by Forgely (clickjacking protection).
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co" },
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/project/:path*", headers: isolationHeaders },
      { source: "/share/:path*", headers: isolationHeaders },
    ];
  },
};

export default nextConfig;
