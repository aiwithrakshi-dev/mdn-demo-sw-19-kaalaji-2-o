/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { describe, expect, it } from "vitest";
import {
  memberAlertReference,
  memberNotificationReference,
} from "./alert-references";

describe("family-facing opaque care references", () => {
  it("removes semantic medicine identifiers from presentation IDs", () => {
    const id = "critical-dose-alert:fictional-senior:medicine-missed";
    const reference = memberAlertReference(id);
    expect(reference).toMatch(/^[a-f0-9]{64}$/);
    expect(reference).not.toContain("medicine");
    expect(reference).not.toContain("critical");
    expect(memberAlertReference(id)).toBe(reference);
    expect(memberAlertReference("different-owned-alert")).not.toBe(reference);
  });
  it("separates notification and alert reference domains", () => {
    expect(memberNotificationReference("owned-id")).not.toBe(
      memberAlertReference("owned-id")
    );
    expect(memberNotificationReference("owned-id")).toMatch(/^[a-f0-9]{64}$/);
  });
});
