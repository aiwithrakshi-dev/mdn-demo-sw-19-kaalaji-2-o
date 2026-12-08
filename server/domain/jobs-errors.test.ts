/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { describe, expect, it } from "vitest";
import { isDuplicateKey } from "./jobs";
describe("durable queue driver errors", () => {
  it("recognizes direct and Drizzle-wrapped MySQL duplicate errors", () => {
    expect(isDuplicateKey({ code: "ER_DUP_ENTRY" })).toBe(true);
    expect(isDuplicateKey({ cause: { code: "ER_DUP_ENTRY", errno: 1062 } })).toBe(true);
    expect(isDuplicateKey({ cause: { cause: { errno: 1062 } } })).toBe(true);
  });
  it("does not swallow an unrelated driver failure", () => {
    expect(isDuplicateKey({ cause: { code: "ER_ACCESS_DENIED_ERROR" } })).toBe(false);
    expect(isDuplicateKey(null)).toBe(false);
  });
});
