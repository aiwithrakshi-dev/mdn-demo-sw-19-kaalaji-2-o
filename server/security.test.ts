/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { describe, expect, it } from "vitest";
import { encryptSensitive, decryptSensitive, hashToken } from "./security";
describe("sensitive care fields", () => {
  it("encrypts Unicode care notes with unique authenticated nonces", () => {
    const plain = "Fictional care note · ಕನ್ನಡ · हिन्दी · call the family";
    const first = encryptSensitive(plain)!;
    const second = encryptSensitive(plain)!;
    expect(first).not.toContain(plain);
    expect(first.split(".")).toHaveLength(3);
    expect(first).not.toBe(second);
    expect(decryptSensitive(first)).toBe(plain);
  });
  it("rejects tampered ciphertext and handles absent fields", () => {
    const parts = encryptSensitive("Fictional observation")!.split(".");
    parts[1] = (parts[1][0] === "A" ? "B" : "A") + parts[1].slice(1);
    expect(decryptSensitive(parts.join("."))).toBeNull();
    expect(encryptSensitive(null)).toBeNull();
    expect(decryptSensitive(null)).toBeNull();
  });
  it("stores token hashes, not reversible raw tokens", () => {
    expect(hashToken("fixture-token")).toMatch(/^[a-f0-9]{64}$/);
    expect(hashToken("fixture-token")).not.toBe("fixture-token");
  });
});
