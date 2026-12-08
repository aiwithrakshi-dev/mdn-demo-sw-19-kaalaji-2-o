/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { describe, expect, it } from "vitest";
import {
  canEditProfileForRole,
  canReadProfileForRole,
  careCallWindowSchema,
  isCurrentFamilyCoordinator,
  isValidCareTime,
  profileFieldNames,
  profilePatchSchema,
} from "./care";

describe("care profile validation and access policy", () => {
  it("accepts only real HH:mm values and ordered windows", () => {
    expect(isValidCareTime("00:00")).toBe(true);
    expect(isValidCareTime("23:59")).toBe(true);
    expect(isValidCareTime("24:00")).toBe(false);
    expect(isValidCareTime("09:60")).toBe(false);
    expect(isValidCareTime("99:99")).toBe(false);
    expect(
      careCallWindowSchema.safeParse({ start: "09:00", end: "11:00" }).success,
    ).toBe(true);
    expect(
      careCallWindowSchema.safeParse({ start: "11:00", end: "09:00" }).success,
    ).toBe(false);
  });

  it("rejects unknown PATCH keys and requires at least one known field", () => {
    expect(
      profilePatchSchema.safeParse({ phone: " +91 99999 00000 " }).success,
    ).toBe(true);
    expect(profilePatchSchema.safeParse({}).success).toBe(false);
    expect(
      profilePatchSchema.safeParse({ phone: "ok", notes: "unexpected" })
        .success,
    ).toBe(false);
    expect(profileFieldNames).toEqual([
      "phone",
      "address",
      "emergency",
      "doctor",
      "healthNotes",
    ]);
  });

  it("keeps family members read-only and consent-gated", () => {
    expect(canEditProfileForRole("family_member")).toBe(false);
    expect(canReadProfileForRole("family_member", false)).toBe(false);
    expect(canReadProfileForRole("family_member", true)).toBe(true);
    expect(canEditProfileForRole("family_admin")).toBe(true);
    expect(canEditProfileForRole("coordinator")).toBe(true);
    expect(canReadProfileForRole("lead", false)).toBe(true);
  });

  it("never grants profile access to platform admin or vendor roles", () => {
    for (const role of ["platform_admin", "admin", "vendor"]) {
      expect(canReadProfileForRole(role, true)).toBe(false);
      expect(canEditProfileForRole(role)).toBe(false);
    }
  });

  it("uses the current family assignment and rejects a stale coordinator ID", () => {
    expect(isCurrentFamilyCoordinator("coordinator-current", "coordinator-current")).toBe(true);
    expect(isCurrentFamilyCoordinator("coordinator-current", "coordinator-stale")).toBe(false);
    expect(isCurrentFamilyCoordinator(null, "coordinator-stale")).toBe(false);
  });
});
