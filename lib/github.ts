import "server-only";

import { cacheLife } from "next/cache";

import { GITHUB_REPO } from "@/lib/github-repo";

/**
 * Star count of the project's GitHub repo, cached for about an hour so
 * visitors never hit GitHub's API directly. Unauthenticated, GitHub allows
 * 60 requests/hour per IP; set GITHUB_TOKEN (any token, no scopes needed)
 * for 5,000. Returns null when GitHub can't be reached or refuses — the
 * button then shows no count, and the failure is only cached for minutes.
 */
export async function getRepoStars(): Promise<number | null> {
  "use cache";
  const token = process.env.GITHUB_TOKEN;
  try {
    const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}`, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "forgely-site",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      signal: AbortSignal.timeout(5000),
    });
    const data = res.ok ? ((await res.json()) as { stargazers_count?: unknown }) : null;
    if (typeof data?.stargazers_count === "number") {
      cacheLife("hours");
      return data.stargazers_count;
    }
  } catch {
    /* network error: fall through */
  }
  cacheLife("minutes");
  return null;
}
