/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { and, eq, inArray } from "drizzle-orm";
import { createHash } from "node:crypto";
import { seniorMemberSharing } from "../drizzle/privacy-schema";
import type { Senior, User } from "../drizzle/schema";
import { effectiveSharing, type MemberSharing } from "../shared/privacy";
import { getDb } from "./db";
export const sharingId = (seniorId: string, userId: number) =>
  createHash("sha256").update(`sharing:${seniorId}:${userId}`).digest("hex");
export const isMember = (user: Pick<User, "appRole">) =>
  ["family_admin", "family_member"].includes(user.appRole);
export async function currentMemberScopes(
  user: User,
  rows: Pick<Senior, "id" | "consent">[]
) {
  const db = await getDb();
  if (!db) throw new Error("Privacy service unavailable");
  const policies =
    isMember(user) && rows.length
      ? await db
          .select()
          .from(seniorMemberSharing)
          .where(
            and(
              eq(seniorMemberSharing.userId, user.id),
              inArray(
                seniorMemberSharing.seniorId,
                rows.map(row => row.id)
              )
            )
          )
      : [];
  const bySenior = new Map(policies.map(row => [row.seniorId, row.scope]));
  return new Map(
    rows.map(row => [
      row.id,
      effectiveSharing(row.consent ?? {}, bySenior.get(row.id)),
    ])
  );
}
export async function currentMemberScope(
  user: User,
  senior: Pick<Senior, "id" | "consent">
): Promise<MemberSharing> {
  return (await currentMemberScopes(user, [senior])).get(senior.id)!;
}
