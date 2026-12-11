import { describe, expect, it } from "vitest";
import { checkBaseUrl, isPrivateHost } from "./url-guard";

describe("url guard", () => {
  it("detects private hosts", () => {
    for (const h of ["localhost", "127.0.0.1", "10.0.0.2", "192.168.1.5", "172.20.0.1", "169.254.169.254", "[::1]", "metadata.google.internal"]) {
      expect(isPrivateHost(h)).toBe(true);
    }
    expect(isPrivateHost("api.together.xyz")).toBe(false);
  });
  it("blocks private URLs only in production without opt-in", () => {
    const prod = { NODE_ENV: "production" };
    expect(checkBaseUrl("http://169.254.169.254/latest", prod)).toMatch(/not allowed/);
    expect(checkBaseUrl("http://localhost:11434/v1", { ...prod, ALLOW_PRIVATE_MODEL_ENDPOINTS: "true" })).toBeNull();
    expect(checkBaseUrl("http://localhost:11434/v1", { NODE_ENV: "development" })).toBeNull();
    expect(checkBaseUrl("https://api.together.xyz/v1", prod)).toBeNull();
    expect(checkBaseUrl("file:///etc/passwd", prod)).toMatch(/http/);
  });
});
