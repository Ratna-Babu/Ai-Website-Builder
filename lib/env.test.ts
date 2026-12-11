import { describe, expect, it } from "vitest";

import { checkEnv } from "./env";

const KEY = Buffer.alloc(32, 7).toString("base64");
const good = {
  NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "x".repeat(40),
  SUPABASE_SERVICE_ROLE_KEY: "y".repeat(40),
  ENCRYPTION_KEY: KEY,
  NEXT_PUBLIC_SITE_URL: "https://forgely.app",
} as unknown as NodeJS.ProcessEnv;

const names = (env: NodeJS.ProcessEnv, required = true) =>
  checkEnv(env)
    .filter((p) => p.required === required)
    .map((p) => p.name);

describe("checkEnv", () => {
  it("accepts a complete configuration", () => {
    expect(checkEnv(good)).toEqual([]);
  });

  it("reports missing required variables by name", () => {
    expect(names({} as NodeJS.ProcessEnv)).toEqual([
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      "SUPABASE_SERVICE_ROLE_KEY",
      "ENCRYPTION_KEY",
    ]);
  });

  it("rejects an encryption key that isn't 32 bytes", () => {
    expect(names({ ...good, ENCRYPTION_KEY: Buffer.alloc(16).toString("base64") })).toEqual(["ENCRYPTION_KEY"]);
  });

  it("rejects a bad Supabase URL", () => {
    expect(names({ ...good, NEXT_PUBLIC_SUPABASE_URL: "abc.supabase.co" })).toEqual(["NEXT_PUBLIC_SUPABASE_URL"]);
  });

  it("only warns about a missing site URL, and not at all on Vercel", () => {
    const rest = { ...good };
    delete rest.NEXT_PUBLIC_SITE_URL;
    expect(names(rest as NodeJS.ProcessEnv)).toEqual([]);
    expect(names(rest as NodeJS.ProcessEnv, false)).toEqual(["NEXT_PUBLIC_SITE_URL"]);
    expect(checkEnv({ ...rest, VERCEL_PROJECT_PRODUCTION_URL: "forgely.vercel.app" } as NodeJS.ProcessEnv)).toEqual([]);
  });

  it("refuses a localhost site URL in production", () => {
    expect(names({ ...good, VERCEL_ENV: "production", NEXT_PUBLIC_SITE_URL: "http://localhost:3000" })).toEqual(["NEXT_PUBLIC_SITE_URL"]);
  });
});
