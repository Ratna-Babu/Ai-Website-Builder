export const APP_NAME = "Forgely";
export const APP_TITLE = `${APP_NAME} - AI Website Builder`;
export const APP_TAGLINE = "Describe it. Watch it build. Ship it.";

/**
 * Public URL of the app: NEXT_PUBLIC_SITE_URL when set, otherwise the Vercel
 * production domain (Vercel provides it automatically), otherwise localhost.
 */
export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/$/, "");
  const vercel = process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}
