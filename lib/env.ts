/**
 * Environment checks, shared by next.config.ts (fails a Vercel build early)
 * and instrumentation.ts (logs at server start). Only names are ever
 * reported, never values. No "server-only" import: next.config loads this.
 */

export type EnvProblem = { name: string; problem: string; required: boolean };

function isUrl(v: string) {
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export function checkEnv(env: NodeJS.ProcessEnv = process.env): EnvProblem[] {
  const problems: EnvProblem[] = [];
  const need = (name: string, ok: (v: string) => boolean, problem: string) => {
    const v = env[name]?.trim();
    if (!v) problems.push({ name, problem: "is not set", required: true });
    else if (!ok(v)) problems.push({ name, problem, required: true });
  };

  need("NEXT_PUBLIC_SUPABASE_URL", isUrl, "must be a URL like https://YOUR-PROJECT.supabase.co");
  need("NEXT_PUBLIC_SUPABASE_ANON_KEY", (v) => v.length > 20, "doesn't look like a Supabase key");
  need("SUPABASE_SERVICE_ROLE_KEY", (v) => v.length > 20, "doesn't look like a Supabase key");
  need(
    "ENCRYPTION_KEY",
    (v) => Buffer.from(v, "base64").length === 32,
    "must be 32 random bytes, base64-encoded (node -e \"console.log(require('crypto').randomBytes(32).toString('base64'))\")",
  );

  const site = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (site && !isUrl(site)) problems.push({ name: "NEXT_PUBLIC_SITE_URL", problem: "must be a full URL like https://forgely.app", required: true });
  if (!site && !env.VERCEL_PROJECT_PRODUCTION_URL) {
    problems.push({ name: "NEXT_PUBLIC_SITE_URL", problem: "is not set (link previews will point at localhost)", required: false });
  }
  if (site && env.VERCEL_ENV === "production" && /localhost|127\.0\.0\.1/.test(site)) {
    problems.push({ name: "NEXT_PUBLIC_SITE_URL", problem: "points at localhost in a production deployment", required: true });
  }
  return problems;
}

export function formatEnvProblems(problems: EnvProblem[]) {
  return problems.map((p) => `  • ${p.name} ${p.problem}`).join("\n");
}
