/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { createHash } from "node:crypto";

/** An opaque presentation reference, not an authorization credential. Routes must
 * still resolve it only inside the actor's current tenant/caseload scope. */
export function memberAlertReference(internalId: string): string {
  return createHash("sha256")
    .update(`kaalaji:member-alert:${internalId}`)
    .digest("hex");
}

export function memberNotificationReference(internalId: string): string {
  return createHash("sha256")
    .update(`kaalaji:member-notification:${internalId}`)
    .digest("hex");
}
