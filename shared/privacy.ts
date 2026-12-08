/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { z } from "zod";
export const sharingKeys = [
  "mood",
  "medicines",
  "healthNotes",
  "messages",
  "recordings",
] as const;
export type SharingKey = (typeof sharingKeys)[number];
export const memberSharingSchema = z
  .object({
    mood: z.boolean(),
    medicines: z.boolean(),
    healthNotes: z.boolean(),
    messages: z.boolean(),
    recordings: z.boolean(),
  })
  .strict();
export type MemberSharing = z.infer<typeof memberSharingSchema>;
/** A member rule can restrict, never override a global withdrawal. Missing legacy
 * member records inherit the parent's existing explicit global choice. */
export function effectiveSharing(
  global: Record<string, boolean>,
  member?: Partial<MemberSharing> | null
): MemberSharing {
  return Object.fromEntries(
    sharingKeys.map(key => [
      key,
      global[key] === true && member?.[key] !== false,
    ])
  ) as MemberSharing;
}
export function fullTranscriptAllowed(scope: MemberSharing): boolean {
  return sharingKeys.every(key => scope[key]);
}
/** Legacy alerts and coordinator notes have no trustworthy content category.
 * Require every text-content scope rather than leaking medicine/mood details
 * through a health-notes-only permission. Recordings remain separately gated. */
export function mixedCareDetailsAllowed(
  scope: Partial<MemberSharing> | null | undefined
): boolean {
  return (["mood", "medicines", "healthNotes", "messages"] as const).every(
    key => scope?.[key] === true
  );
}
/** Bookings can reveal the existence and timing of private care, so omit them
 * entirely when the viewer lacks the senior's current health-notes permission. */
export function filterBookingsByVisibleHealthNotes<
  T extends { seniorId: string },
>(
  bookings: readonly T[],
  canSeeHealthNotes: (seniorId: string) => boolean
): T[] {
  return bookings.filter(booking => canSeeHealthNotes(booking.seniorId));
}
export const PRIVATE_UPDATE =
  "Your parent has chosen not to share these details.";
export const URGENT_NOTIFICATION =
  "Urgent: contact your parent and coordinator now. Call 112 for immediate help.";
export const CARE_NOTIFICATION =
  "A care update is available. Open Kaalaji to review what your parent shares.";
