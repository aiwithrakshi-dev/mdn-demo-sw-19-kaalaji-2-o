/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { describe, expect, it } from "vitest";
import {
  endpointHash,
  isAllowedPushEndpoint,
  parsePushSubscription,
  validatePushEndpoint,
} from "./push";

describe("push endpoint policy", () => {
  it("accepts HTTPS endpoints from the supported push providers", () => {
    expect(
      isAllowedPushEndpoint("https://fcm.googleapis.com/fcm/send/example")
    ).toBe(true);
    expect(
      isAllowedPushEndpoint(
        "https://updates.push.services.mozilla.com/wpush/v2/example"
      )
    ).toBe(true);
    expect(
      isAllowedPushEndpoint("https://web.push.apple.com/3/device/example")
    ).toBe(true);
  });

  it("rejects non-HTTPS, unapproved, userinfo, port, and IP endpoints", () => {
    expect(
      isAllowedPushEndpoint("http://fcm.googleapis.com/fcm/send/example")
    ).toBe(false);
    expect(isAllowedPushEndpoint("https://evil.example/fcm/send/example")).toBe(
      false
    );
    expect(
      isAllowedPushEndpoint("https://fcm.googleapis.com:443/fcm/send/example")
    ).toBe(false);
    expect(
      isAllowedPushEndpoint(
        "https://attacker@fcm.googleapis.com/fcm/send/example"
      )
    ).toBe(false);
    expect(isAllowedPushEndpoint("https://127.0.0.1/fcm/send/example")).toBe(
      false
    );
    expect(isAllowedPushEndpoint("https://[::1]/fcm/send/example")).toBe(false);
  });
});

describe("push subscription parsing", () => {
  const valid = {
    endpoint: "https://fcm.googleapis.com/fcm/send/example",
    expirationTime: null,
    keys: { p256dh: "abc_DEF-123", auth: "auth_123" },
  };

  it("returns a sanitized subscription", () => {
    expect(parsePushSubscription(valid)).toEqual(valid);
  });

  it("rejects malformed keys and endpoints", () => {
    expect(() =>
      parsePushSubscription({ ...valid, endpoint: "http://127.0.0.1" })
    ).toThrow("approved push provider");
    expect(() =>
      parsePushSubscription({
        ...valid,
        keys: { p256dh: "not base64!", auth: "x" },
      })
    ).toThrow("Invalid push subscription");
    expect(() =>
      validatePushEndpoint("https://fcm.googleapis.com:8443/send")
    ).toThrow();
  });

  it("hashes the same endpoint deterministically without exposing it", () => {
    const first = endpointHash(valid.endpoint);
    expect(first).toHaveLength(64);
    expect(endpointHash(valid.endpoint)).toBe(first);
    expect(first).not.toContain("fcm.googleapis.com");
  });
});
