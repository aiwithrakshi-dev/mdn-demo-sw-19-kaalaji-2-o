/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { describe, expect, it } from "vitest";
import {
  isDemoModeEnabled,
  isPublicDemoSimulatorSlug,
} from "./demo-mode";

describe("public demo-mode gate", () => {
  it("enables fixture-backed experiences only for the exact true value", () => {
    expect(isDemoModeEnabled("true")).toBe(true);
    for (const value of [undefined, "", "false", "TRUE", "1", "yes"])
      expect(isDemoModeEnabled(value)).toBe(false);
  });

  it("recognizes only the public synthetic simulator fixtures", () => {
    for (const slug of ["lakshmi", "ramesh", "kamala", "shivanna"])
      expect(isPublicDemoSimulatorSlug(slug)).toBe(true);
    expect(isPublicDemoSimulatorSlug("senior-private-123")).toBe(false);
  });
});
