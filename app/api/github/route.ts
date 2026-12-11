import { getRepoStars } from "@/lib/github";

/** `{ stars }` for the header's GitHub button (cached server-side for about an hour). */
export async function GET() {
  const stars = await getRepoStars();
  // Never let browsers/CDNs hold on to a failed lookup.
  const cache = stars === null ? "no-store" : "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400";
  return Response.json({ stars }, { headers: { "Cache-Control": cache } });
}
