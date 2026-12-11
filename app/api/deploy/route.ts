import JSZip from "jszip";
import { z } from "zod";

import { jsonError, migrationHint, readJson, requireUser, withErrors } from "@/lib/api";
import { createSite, deployZip, getNetlifyToken, getSite, NetlifyError } from "@/lib/deploy/netlify";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getErrorMessage } from "@/lib/utils";

export const maxDuration = 120;

const MAX_TOTAL_BYTES = 40 * 1024 * 1024;

const Body = z.object({
  projectId: z.uuid(),
  /** Built output (`dist/`), path → base64 contents. */
  files: z.record(z.string().min(1).max(300), z.string()),
});

const SPA_REDIRECTS = "/*    /index.html   200\n";

/** Publish a project's production build to Netlify with the user's own token. */
async function handlePOST(req: Request) {
  const auth = await requireUser();
  if ("error" in auth) return auth.error;
  const { supabase, user } = auth;
  const limited = await enforceRateLimit(user.id, "deploy");
  if (limited) return limited;

  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) return jsonError("The build upload was incomplete. Try publishing again.");
  const { projectId, files } = parsed.data;

  if (!files["index.html"]) return jsonError("The build has no index.html. Make sure the app builds, then publish again.");
  let total = 0;
  const zip = new JSZip();
  for (const [path, b64] of Object.entries(files)) {
    if (path.startsWith("/") || path.split("/").some((seg) => seg === ".." || seg === "")) return jsonError(`Invalid path: ${path}`);
    const bytes = Buffer.from(b64, "base64");
    total += bytes.length;
    if (total > MAX_TOTAL_BYTES) return jsonError("The build is larger than 40 MB. Use smaller or remote images and try again.", 413, "too_large");
    zip.file(path, bytes);
  }
  // Client-side routing: serve index.html for unknown paths (unless the app ships its own rules).
  if (!files["_redirects"]) zip.file("_redirects", SPA_REDIRECTS);

  const { data: project, error } = await supabase
    .from("projects")
    .select("id, title, netlify_site_id")
    .eq("id", projectId)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (error) return jsonError(migrationHint(error) ?? "Couldn't load this project. Try again in a moment.", 500, migrationHint(error) ? "migration" : "server");
  if (!project) return jsonError("This project doesn't exist anymore, or it isn't yours.", 404);

  const token = await getNetlifyToken(user.id);
  if (!token) return jsonError("Connect Netlify first (Settings → Deploy).", 402, "missing_key");

  try {
    const archive = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });

    // Reuse the project's site; recreate it if it was deleted on Netlify.
    let site = project.netlify_site_id ? await getSite(token, project.netlify_site_id).catch(() => null) : null;
    if (!site) site = await createSite(token, project.title);

    const deploy = await deployZip(token, site.id, archive);
    const url = site.ssl_url ?? deploy.ssl_url ?? site.url;
    const deployedAt = new Date().toISOString();

    await supabase.from("projects").update({ netlify_site_id: site.id, deploy_url: url, deployed_at: deployedAt }).eq("id", project.id);
    return Response.json({ url, deployedAt, adminUrl: site.admin_url ?? null, state: deploy.state });
  } catch (err) {
    if (err instanceof NetlifyError && err.status === 401) return jsonError(err.message, 400, "invalid_key");
    if (err instanceof NetlifyError && err.status === 429) return jsonError("Netlify is rate-limiting deploys. Wait a minute and try again.", 429, "rate_limited");
    if (err instanceof NetlifyError) return jsonError(err.message, 502, "server");
    return jsonError(`Couldn't reach Netlify: ${getErrorMessage(err)}`, 502, "network");
  }
}

export const POST = withErrors(handlePOST);
