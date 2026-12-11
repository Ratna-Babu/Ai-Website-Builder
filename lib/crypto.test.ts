import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { decrypt, encrypt, keyHint } from "./crypto";

describe("crypto", () => {
  const key = randomBytes(32);
  it("round-trips", () => {
    const secret = "sk-ant-test-1234567890";
    const enc = encrypt(secret, key);
    expect(enc).not.toContain(secret);
    expect(decrypt(enc, key)).toBe(secret);
  });
  it("uses a fresh IV every time", () => {
    expect(encrypt("a", key)).not.toBe(encrypt("a", key));
  });
  it("rejects tampering and wrong keys", () => {
    const enc = encrypt("secret", key);
    const [iv, tag, data] = enc.split(".");
    const flipped = Buffer.from(data, "base64");
    flipped[0] ^= 1;
    expect(() => decrypt([iv, tag, flipped.toString("base64")].join("."), key)).toThrow();
    expect(() => decrypt(enc, randomBytes(32))).toThrow();
  });
  it("hints only the last 4 characters", () => {
    expect(keyHint("sk-abcdef1234")).toBe("••••1234");
  });
});
