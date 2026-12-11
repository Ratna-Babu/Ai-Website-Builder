import { describe, expect, it } from "vitest";

import { toSegments } from "@/lib/artifact/parser";
import { AppError, errorFromResponse, friendlyAIError, friendlyAuthError, friendlyDbError, toAppError } from "@/lib/errors";
import { isStarterApp, TEMPLATE_FILES } from "@/lib/template/files";
import { installErrorMessage } from "@/lib/webcontainer/runtime";

describe("friendlyAIError", () => {
  const model = "openai:gpt-5";
  const apiError = (statusCode: number, message: string, responseBody = "") => Object.assign(new Error(message), { name: "AI_APICallError", statusCode, responseBody });

  it("maps provider HTTP failures to codes", () => {
    expect(friendlyAIError(apiError(401, "Incorrect API key provided"), model).code).toBe("invalid_key");
    expect(friendlyAIError(apiError(429, "Rate limit reached"), model).code).toBe("rate_limited");
    expect(friendlyAIError(apiError(429, "You exceeded your current quota"), model).code).toBe("quota");
    expect(friendlyAIError(apiError(529, "Overloaded"), model).code).toBe("overloaded");
    expect(friendlyAIError(apiError(400, "This model's maximum context length is 128000 tokens"), model).code).toBe("context_length");
    expect(friendlyAIError(apiError(404, "The model `gpt-9` does not exist"), model).code).toBe("model_not_found");
  });

  it("names the provider and digs into retry wrappers", () => {
    const retry = Object.assign(new Error("Failed after 3 attempts"), { name: "AI_RetryError", lastError: apiError(401, "invalid x-api-key") });
    const e = friendlyAIError(retry, "anthropic:claude-opus-5-5");
    expect(e.code).toBe("invalid_key");
    expect(e.message).toMatch(/Anthropic/);
  });

  it("treats connection failures as network errors", () => {
    expect(friendlyAIError(new TypeError("fetch failed"), model).code).toBe("network");
  });

  it("keeps unknown details but clips them", () => {
    const e = friendlyAIError(new Error("x".repeat(1000)), model);
    expect(e.code).toBe("unknown");
    expect(e.message.length).toBeLessThan(320);
  });
});

describe("friendlyDbError", () => {
  it("recognises common PostgREST / Postgres codes", () => {
    expect(friendlyDbError({ code: "42501", message: "new row violates row-level security policy" }).code).toBe("forbidden");
    expect(friendlyDbError({ code: "42703", message: "column projects.listed does not exist" }).code).toBe("migration");
    expect(friendlyDbError({ code: "PGRST301", message: "JWT expired" }).code).toBe("unauthenticated");
    expect(friendlyDbError({ code: "23505", message: "duplicate key" }).code).toBe("conflict");
    expect(friendlyDbError({ message: "TypeError: Failed to fetch" }).code).toMatch(/network|offline/);
  });

  it("mentions the action that failed", () => {
    expect(friendlyDbError({ code: "XX000", message: "boom" }, "rename this project").message).toMatch(/rename this project/);
  });
});

describe("friendlyAuthError", () => {
  it("rewrites Supabase Auth messages", () => {
    expect(friendlyAuthError({ code: "invalid_credentials", message: "Invalid login credentials" }).message).toMatch(/don't match/);
    expect(friendlyAuthError({ message: "Email not confirmed" }).message).toMatch(/Confirm your email/);
    expect(friendlyAuthError({ code: "user_already_exists", message: "User already registered" }).code).toBe("conflict");
    expect(friendlyAuthError({ code: "over_email_send_rate_limit", message: "email rate limit exceeded", status: 429 }).code).toBe("rate_limited");
  });
});

describe("errorFromResponse / toAppError", () => {
  it("uses the API's code and message", async () => {
    const res = Response.json({ error: "Add a key first.", code: "missing_key" }, { status: 402 });
    const e = await errorFromResponse(res);
    expect(e).toBeInstanceOf(AppError);
    expect(e.code).toBe("missing_key");
    expect(e.message).toBe("Add a key first.");
  });

  it("derives a code from the status when the body isn't JSON", async () => {
    const e = await errorFromResponse(new Response("<html>Bad gateway</html>", { status: 502 }));
    expect(e.code).toBe("server");
    expect(e.retryable).toBe(true);
    expect((await errorFromResponse(new Response("", { status: 401 }))).code).toBe("unauthenticated");
  });

  it("normalises thrown values", () => {
    expect(toAppError(new TypeError("Failed to fetch")).code).toMatch(/network|offline/);
    expect(toAppError("weird").message).toBe("weird");
  });
});

describe("chat error segments", () => {
  it("carry the error code from <forge-error code>", () => {
    const segs = toSegments('Working on it.\n<forge-error code="rate_limited">Slow down</forge-error>', false);
    const err = segs.find((s) => s.type === "error");
    expect(err).toMatchObject({ type: "error", message: "Slow down", code: "rate_limited" });
  });

  it("still parse legacy errors without a code", () => {
    const err = toSegments("<forge-error>Old failure</forge-error>", false).find((s) => s.type === "error");
    expect(err).toMatchObject({ type: "error", message: "Old failure" });
  });
});

describe("installErrorMessage", () => {
  it("names a package that doesn't exist", () => {
    const log = "npm error code E404\nnpm error 404 Not Found - GET https://registry.npmjs.org/react-fancy-thing - Not found\nnpm error 404 'react-fancy-thing@^2.0.0' is not in this registry.";
    expect(installErrorMessage(log, 1)).toMatch(/“react-fancy-thing” doesn't exist/);
  });

  it("handles scoped packages and peer conflicts", () => {
    expect(installErrorMessage("npm error 404 '@acme/ui@1.0.0' is not in this registry.", 1)).toMatch(/“@acme\/ui”/);
    expect(installErrorMessage("npm error code ERESOLVE\nnpm error ERESOLVE unable to resolve dependency tree", 1)).toMatch(/incompatible versions/);
  });

  it("falls back to the exit code", () => {
    expect(installErrorMessage("something odd", 7)).toMatch(/exit code 7/);
  });
});

describe("isStarterApp", () => {
  it("detects the current and older starter page", () => {
    expect(isStarterApp(TEMPLATE_FILES["src/App.tsx"])).toBe(true);
    expect(isStarterApp(undefined)).toBe(true);
    expect(isStarterApp('export default function App() { return <h1>Ready to build</h1>; }')).toBe(true);
    expect(isStarterApp("export default function App() { return <Landing />; }")).toBe(false);
  });
});
