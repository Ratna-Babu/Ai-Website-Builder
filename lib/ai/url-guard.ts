/**
 * Basic SSRF guard for user-supplied OpenAI-compatible base URLs.
 * In production, private / loopback / link-local hosts are rejected unless
 * ALLOW_PRIVATE_MODEL_ENDPOINTS=true (e.g. a self-hosted install talking to Ollama).
 * Note: this checks the literal host only; it does not resolve DNS.
 */
const PRIVATE_V4 = [/^10\./, /^127\./, /^169\.254\./, /^192\.168\./, /^172\.(1[6-9]|2\d|3[01])\./, /^0\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./];

export function isPrivateHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) return true;
  if (PRIVATE_V4.some((r) => r.test(h))) return true;
  if (h === "::1" || h === "::" || h.startsWith("fc") || h.startsWith("fd") || h.startsWith("fe80")) return true;
  if (h === "metadata.google.internal") return true;
  return false;
}

export function checkBaseUrl(raw: string, env: Record<string, string | undefined> = process.env): string | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return "Invalid URL";
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return "URL must use http or https";
  const allowPrivate = env.ALLOW_PRIVATE_MODEL_ENDPOINTS === "true" || env.NODE_ENV !== "production";
  if (!allowPrivate && isPrivateHost(url.hostname)) {
    return "Private network addresses are not allowed on this server. Use a public endpoint (or set ALLOW_PRIVATE_MODEL_ENDPOINTS=true when self-hosting).";
  }
  return null;
}
