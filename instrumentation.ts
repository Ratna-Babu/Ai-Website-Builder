/** Runs once when a server instance starts: report configuration problems by name. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { checkEnv, formatEnvProblems } = await import("@/lib/env");
  const problems = checkEnv();
  if (!problems.length) return;
  const required = problems.filter((p) => p.required);
  const optional = problems.filter((p) => !p.required);
  if (required.length) console.error(`[forgely] Missing or invalid configuration:\n${formatEnvProblems(required)}`);
  if (optional.length) console.warn(`[forgely] Configuration warnings:\n${formatEnvProblems(optional)}`);
}
