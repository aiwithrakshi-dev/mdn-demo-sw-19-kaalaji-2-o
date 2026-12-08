/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import type { Express, Request, RequestHandler, Response } from "express";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "./db";
import {
  activity,
  seniorConsents,
  users,
  type Senior,
  type User,
} from "../drizzle/schema";
import { seniorMemberSharing } from "../drizzle/privacy-schema";
import { effectiveSharing, memberSharingSchema } from "../shared/privacy";
import { isMember, sharingId } from "./privacy";
type AuthRequest = Request & { authUser?: User };
export function registerMemberSharingRoutes(
  app: Express,
  ports: {
    requireAuth: RequestHandler;
    sensitive: RequestHandler;
    visibleSenior: (user: User, id: string) => Promise<Senior | undefined>;
  }
) {
  const handle =
    (
      fn: (req: AuthRequest, res: Response) => Promise<unknown>
    ): RequestHandler =>
    (req, res) => {
      void fn(req, res).catch(error =>
        res
          .status(error instanceof z.ZodError ? 400 : 500)
          .json({
            error:
              error instanceof z.ZodError
                ? "Provide all five sharing choices, a reason and evidence."
                : "Privacy choices could not be processed.",
          })
      );
    };
  app.get(
    "/api/v1/seniors/:id/sharing",
    ports.requireAuth,
    handle(async (req, res) => {
      const user = req.authUser!;
      const senior = await ports.visibleSenior(user, req.params.id);
      if (!senior) return res.status(404).json({ error: "Senior not found" });
      const db = await getDb();
      if (!db)
        return res.status(503).json({ error: "Privacy service unavailable" });
      const members = await db
        .select({ userId: users.id, name: users.name, role: users.appRole })
        .from(users)
        .where(eq(users.familyId, senior.familyId));
      const policies = await db
        .select()
        .from(seniorMemberSharing)
        .where(
          and(
            eq(seniorMemberSharing.seniorId, senior.id),
            eq(seniorMemberSharing.familyId, senior.familyId)
          )
        );
      return res.json({
        seniorId: senior.id,
        globalConsent: senior.consent,
        members: members
          .filter(
            member =>
              ["family_admin", "family_member"].includes(member.role) &&
              (!isMember(user) || member.userId === user.id)
          )
          .map(member => {
            const policy = policies.find(row => row.userId === member.userId);
            return {
              ...member,
              scope: policy?.scope ?? null,
              effectiveScope: effectiveSharing(senior.consent, policy?.scope),
              givenAt: policy?.givenAt ?? null,
              evidence: isMember(user) ? undefined : policy?.evidence,
            };
          }),
      });
    })
  );
  app.put(
    "/api/v1/seniors/:id/sharing/:userId",
    ports.requireAuth,
    ports.sensitive,
    handle(async (req, res) => {
      const user = req.authUser!;
      if (!["coordinator", "coordinator_lead"].includes(user.appRole))
        return res
          .status(403)
          .json({
            error:
              "Only a coordinator may record the parent's member-specific choices.",
          });
      const senior = await ports.visibleSenior(user, req.params.id);
      if (!senior) return res.status(404).json({ error: "Senior not found" });
      const memberId = z.coerce
        .number()
        .int()
        .positive()
        .parse(req.params.userId);
      const body = z
        .object({
          scope: memberSharingSchema,
          reason: z.string().trim().min(3).max(70),
          evidence: z.string().trim().min(3).max(160),
        })
        .strict()
        .parse(req.body);
      const db = await getDb();
      if (!db)
        return res.status(503).json({ error: "Privacy service unavailable" });
      const member = (
        await db
          .select()
          .from(users)
          .where(
            and(eq(users.id, memberId), eq(users.familyId, senior.familyId))
          )
          .limit(1)
      )[0];
      if (!member || !isMember(member))
        return res.status(404).json({ error: "Member not found" });
      const timestamp = new Date();
      const values = {
        familyId: senior.familyId,
        seniorId: senior.id,
        userId: memberId,
        scope: body.scope,
        givenBy: user.openId,
        evidence: body.evidence,
        givenAt: timestamp,
      };
      await db.transaction(async tx => {
        await tx
          .insert(seniorMemberSharing)
          .values({ id: sharingId(senior.id, memberId), ...values })
          .onDuplicateKeyUpdate({ set: values });
        await tx
          .insert(seniorConsents)
          .values({
            id: randomUUID(),
            seniorId: senior.id,
            scope: body.scope,
            givenBy: user.openId,
            evidence: `member:${memberId};${body.reason};${body.evidence}`,
          });
        await tx
          .insert(activity)
          .values({
            id: randomUUID(),
            familyId: senior.familyId,
            userId: user.id,
            action: "consent.member.recorded",
            details: JSON.stringify({
              seniorId: senior.id,
              memberId,
              scopes: Object.keys(body.scope),
            }),
          });
      });
      return res.json({
        userId: memberId,
        scope: body.scope,
        effectiveScope: effectiveSharing(senior.consent, body.scope),
        givenAt: timestamp,
      });
    })
  );
}
