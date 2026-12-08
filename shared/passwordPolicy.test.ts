/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { describe, expect, it } from "vitest";
import { newPasswordSchema } from "./passwordPolicy";
describe("new account password policy", () => {
  it("requires ten characters with a letter and number", () => {
    for (const value of ["Abc123", "abcdefghijk", "123456789012"]) expect(newPasswordSchema.safeParse(value).success).toBe(false);
    expect(newPasswordSchema.safeParse("VerandahCare27!").success).toBe(true);
  });
  it("rejects selected common credentials but preserves the explicit fictional demo fixture", () => {
    expect(newPasswordSchema.safeParse("password123").success).toBe(false);
    expect(newPasswordSchema.safeParse("Demo@12345").success).toBe(true);
  });
});
