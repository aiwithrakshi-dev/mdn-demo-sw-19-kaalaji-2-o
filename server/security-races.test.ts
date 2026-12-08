/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { describe, expect, it } from "vitest";
import { getCallScript } from "../shared/callEngine";
import {
  claimAffectedOne,
  fromCallSnapshot,
  toCallSnapshot,
} from "./security-races";

describe("security race invariants", () => {
  it("accepts exactly one affected row as an atomic token claim", () => {
    expect(claimAffectedOne({ affectedRows: 1 })).toBe(true);
    expect(claimAffectedOne({ affectedRows: 0 })).toBe(false);
    expect(claimAffectedOne({ affectedRows: 2 })).toBe(false);
    expect(claimAffectedOne(undefined)).toBe(false);
  });

  it("freezes script prompts and medicine names for a call", () => {
    const engine = {
      steps: getCallScript("en", "Lakshmi", ["Tablet A"], []).steps,
      med: [{ id: "med-a", name: "Tablet A" }],
    };
    const snapshot = toCallSnapshot(engine);
    const call = {
      scriptSnapshot: snapshot.steps,
      medicineSnapshot: snapshot.med,
    };
    (engine.steps[0] as { prompt: string }).prompt = "mutated";
    engine.med[0]!.name = "Tablet B";
    const restored = fromCallSnapshot(call);
    expect(restored?.steps[0]?.prompt).toContain("Hello Lakshmi");
    expect(restored?.med[0]?.name).toBe("Tablet A");
  });

  it("keeps legacy calls on the existing fallback path", () => {
    expect(
      fromCallSnapshot({ scriptSnapshot: null, medicineSnapshot: null })
    ).toBeNull();
  });
});
