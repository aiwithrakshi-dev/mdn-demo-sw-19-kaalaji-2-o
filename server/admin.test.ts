/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { describe, expect, it } from "vitest";
import {
  buildFallbackScript,
  canAccessAdmin,
  DEFAULT_PLANS,
  isDraftCallScript,
  validateCallScriptForApproval,
} from "./admin";
import {
  buildApprovedCallScriptTemplate,
  type ApprovedScriptRow,
} from "./approved-call-script";

describe("admin controls", () => {
  it("limits admin access to platform admins and coordinator leads", () => {
    expect(
      canAccessAdmin({ appRole: "platform_admin", role: "admin" }, [
        "platform_admin",
      ])
    ).toBe(true);
    expect(
      canAccessAdmin({ appRole: "coordinator_lead", role: "user" }, [
        "coordinator_lead",
      ])
    ).toBe(true);
    expect(
      canAccessAdmin({ appRole: "coordinator", role: "user" }, [
        "platform_admin",
        "coordinator_lead",
      ])
    ).toBe(false);
    expect(
      canAccessAdmin({ appRole: "platform_admin", role: "admin" }, [
        "coordinator_lead",
      ])
    ).toBe(false);
    expect(
      canAccessAdmin({ appRole: "coordinator", role: "user" }, [
        "coordinator_lead",
      ])
    ).toBe(false);
    expect(
      canAccessAdmin({ appRole: "coordinator", role: "user" }, ["coordinator"])
    ).toBe(true);
    expect(
      canAccessAdmin(undefined, ["platform_admin", "coordinator_lead"])
    ).toBe(false);
  });

  it("seeds an explicit demo plan with no billing", () => {
    expect(DEFAULT_PLANS).toContainEqual(
      expect.objectContaining({
        id: "demo",
        label: "Demo plan no billing",
        billing: "none",
      })
    );
  });

  it("allows edits only while a call-script row is a draft", () => {
    expect(isDraftCallScript("draft")).toBe(true);
    expect(isDraftCallScript("approved")).toBe(false);
    expect(isDraftCallScript("archived")).toBe(false);
  });

  it("uses the approved loader as the approval gate", async () => {
    const row: ApprovedScriptRow = {
      id: 7,
      language: "en",
      version: 2,
      status: "draft",
      scriptJSON: buildApprovedCallScriptTemplate("en"),
      approvedAt: null,
      approvedBy: null,
    };
    await expect(validateCallScriptForApproval(row)).resolves.toBeUndefined();
    await expect(
      validateCallScriptForApproval({ ...row, scriptJSON: { steps: [] } })
    ).rejects.toThrow(/approved call script rejected|steps/i);
  });

  it("uses the approved deterministic script fallback in each supported language", async () => {
    for (const language of ["en", "hi", "kn"] as const) {
      const script = await buildFallbackScript(language);
      expect(script.language).toBe(language);
      expect(script.steps.length).toBeGreaterThan(0);
      expect(script.steps.every(step => typeof step.prompt === "string")).toBe(
        true
      );
    }
  });
});
