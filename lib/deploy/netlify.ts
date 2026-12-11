import "server-only";

import { decrypt } from "@/lib/crypto";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Minimal Netlify REST client for "zip deploys".
 * Docs: https://docs.netlify.com/api/get-started/#deploy-with-the-api
 * The user's personal access token is stored encrypted in `api_keys`
 * under the pseudo-provider "netlify" (never sent to the browser).
 */

export const NETLIFY_PROVIDER = "netlify";
const API = "https://api.netlify.com/api/v1";

export class NetlifyError extends Error {
  constructor(
    message: string,
    public status = 500,
  ) {
    super(message);
  }
}

export async function getNetlifyToken(userId: string): Promise<string | null> {
  const { data } = await createAdminClient()
    .from("api_keys")
    .select("encrypted_key")
    .eq("user_id", userId)
    .eq("provider", NETLIFY_PROVIDER)
    .maybeSingle();
  return data ? decrypt(data.encrypted_key) : null;
}

async function call<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const detail = body?.message ?? body?.errors ?? res.statusText;
    if (res.status === 401) throw new NetlifyError("Netlify rejected the token. Reconnect Netlify in Settings → Deploy.", 401);
    throw new NetlifyError(`Netlify: ${typeof detail === "string" ? detail : JSON.stringify(detail)}`, res.status);
  }
  return (await res.json()) as T;
}

export type NetlifyUser = { id: string; full_name?: string; email?: string; slug?: string };
export type NetlifySite = { id: string; name: string; url: string; ssl_url?: string; admin_url?: string };
type NetlifyDeploy = { id: string; state: string; error_message?: string | null; ssl_url?: string; deploy_ssl_url?: string };

export function getNetlifyUser(token: string) {
  return call<NetlifyUser>(token, "/user");
}

function siteName(title: string) {
  const base = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 36) || "forgely-app";
  return `${base}-${Math.random().toString(36).slice(2, 7)}`;
}

export async function createSite(token: string, title: string): Promise<NetlifySite> {
  try {
    return await call<NetlifySite>(token, "/sites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: siteName(title) }),
    });
  } catch (err) {
    // Name taken / invalid → let Netlify pick a random name.
    if (err instanceof NetlifyError && err.status === 422) {
      return call<NetlifySite>(token, "/sites", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    }
    throw err;
  }
}

export function getSite(token: string, siteId: string) {
  return call<NetlifySite>(token, `/sites/${encodeURIComponent(siteId)}`);
}

/** Upload a zip of the built site and wait (briefly) until Netlify has processed it. */
export async function deployZip(token: string, siteId: string, zip: Uint8Array): Promise<NetlifyDeploy> {
  let deploy = await call<NetlifyDeploy>(token, `/sites/${encodeURIComponent(siteId)}/deploys`, {
    method: "POST",
    headers: { "Content-Type": "application/zip" },
    body: zip as unknown as BodyInit,
  });
  const started = Date.now();
  while (!["ready", "error"].includes(deploy.state) && Date.now() - started < 60_000) {
    await new Promise((r) => setTimeout(r, 1500));
    deploy = await call<NetlifyDeploy>(token, `/deploys/${encodeURIComponent(deploy.id)}`);
  }
  if (deploy.state === "error") throw new NetlifyError(`Netlify could not publish the site: ${deploy.error_message ?? "unknown error"}`);
  return deploy;
}
