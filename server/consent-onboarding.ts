/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import type { Express, Request, RequestHandler, Response } from "express";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "./db";
import { verifyConsentVoiceEvidence } from "./consent-voice-proof";
import {
  activity,
  seniorConsents,
  seniors,
  type Senior,
  type User,
} from "../drizzle/schema";
import {
  consentOnboardingSessions,
  type ConsentOnboardingSession,
} from "../drizzle/consent-schema";
import {
  CONSENT_SCOPES,
  classifyConsentAnswer,
  consentCopy,
  emptyConsent,
  isConsentLanguage,
  isCoordinatorRole,
  nextConsent,
  questionFor,
  type ConsentEvidence,
  type ConsentLanguage,
  type ConsentMap,
  type ConsentScope,
  type ReplyChannel,
} from "../shared/consent-onboarding";

type AuthRequest = Request & { authUser?: User };

/** Exact integration contract for server/rest.ts. */
export type ConsentOnboardingPorts = {
  requireAuth: RequestHandler;
  sensitive: RequestHandler;
  visibleSenior: (user: User, id: string) => Promise<Senior | undefined>;
};

class ConsentOnboardingHttpError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
  }
}

const startBodySchema = z
  .object({ language: z.enum(["en", "hi", "kn"]).optional(), reason: z.string().trim().min(10).max(100) })
  .strict();

const voiceEvidenceSchema = z
  .object({
    source: z.literal("server-transcription"),
    endpoint: z.literal("/api/v1/simulator/voice"),
    sessionId: z.string().uuid(),
    prompt: z.enum(CONSENT_SCOPES),
    transcript: z.string().trim().min(1).max(300),
    language: z.enum(["en", "hi", "kn"]),
    transcribedAt: z.coerce.date(),
    proof: z.string().min(1).max(2048),
  })
  .strict();

const replyBodySchema = z
  .object({
    prompt: z.enum(CONSENT_SCOPES),
    answer: z.string().trim().min(1).max(300),
    channel: z.enum(["text", "keypad", "voice"]),
    voiceEvidence: voiceEvidenceSchema.optional(),
  })
  .strict()
  .superRefine((body, ctx) => {
    if (body.channel === "voice" && !body.voiceEvidence) {
      ctx.addIssue({
        code: "custom",
        path: ["voiceEvidence"],
        message:
          "Voice replies require the matching server-transcription evidence.",
      });
    }
    if (body.channel !== "voice" && body.voiceEvidence) {
      ctx.addIssue({
        code: "custom",
        path: ["voiceEvidence"],
        message: "Text and keypad replies cannot carry voice evidence.",
      });
    }
  });

type ReplyBody = z.infer<typeof replyBodySchema>;
type ReplyResult = {
  kind: "accepted" | "repeat" | "paused";
  session: ConsentOnboardingSession;
  consent: ConsentMap;
  decision?: "granted" | "denied" | "unknown";
  evidence: ConsentEvidence;
};

function now() {
  return new Date();
}

function roleOf(user: User): string {
  return user.appRole || user.role || "";
}

function assertCoordinator(user: User) {
  if (!isCoordinatorRole(roleOf(user))) {
    throw new ConsentOnboardingHttpError(
      403,
      "Only a coordinator or coordinator lead may run consent onboarding."
    );
  }
}

function normalizedLanguage(value: string | null | undefined): ConsentLanguage {
  return isConsentLanguage(value) ? value : "en";
}

function consentFromSenior(senior: Pick<Senior, "consent">): ConsentMap {
  const consent = emptyConsent();
  for (const key of CONSENT_SCOPES)
    consent[key] = senior.consent?.[key] === true;
  return consent;
}

function evidenceText(evidence: ConsentEvidence, reason: string): string {
  // The durable session retains the exact question, answer and timestamp.
  // Keep the append-only event reference complete rather than truncating JSON.
  return `session:${evidence.sessionId};prompt:${evidence.prompt};${evidence.decision};${evidence.channel};reason:${reason}`;
}

function responseFor(
  session: ConsentOnboardingSession,
  consent: ConsentMap,
  language: ConsentLanguage,
  extra: {
    answerAccepted?: boolean;
    decision?: "granted" | "denied" | "unknown";
    evidence?: ConsentEvidence;
  } = {}
) {
  const scope =
    session.status === "in_progress" && session.step < CONSENT_SCOPES.length
      ? CONSENT_SCOPES[session.step]
      : null;
  return {
    sessionId: session.id,
    seniorId: session.seniorId,
    language,
    mode: "local_in_person_simulator",
    serviceCallStarted: false,
    recordingAllowed: consent.recordings === true,
    status: session.status,
    step: session.step,
    totalSteps: CONSENT_SCOPES.length,
    attempts: session.answers.length,
    answerAccepted: extra.answerAccepted ?? null,
    decision: extra.decision ?? null,
    evidence: extra.evidence ?? null,
    consent,
    promptKey: scope,
    prompt: scope ? questionFor(language, scope) : null,
    choices: scope
      ? {
          yes: "1",
          no: "2",
          yesLabel: consentCopy[language].yes,
          noLabel: consentCopy[language].no,
        }
      : null,
    repeatMessage: consentCopy[language].repeat,
  };
}

function handler(
  fn: (req: AuthRequest, res: Response) => Promise<unknown>
): RequestHandler {
  return (req, res) => {
    void fn(req as AuthRequest, res).catch(error => {
      if (error instanceof z.ZodError) {
        res.status(400).json({
          error: error.issues
            .map(issue => `${issue.path.join(".") || "body"}: ${issue.message}`)
            .join("; "),
        });
        return;
      }
      if (error instanceof ConsentOnboardingHttpError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      console.error("[consent-onboarding] request failed", { name: error instanceof Error ? error.name : "UnknownError" });
      res
        .status(500)
        .json({
          error: "Consent onboarding could not be saved. Please try again.",
        });
    });
  };
}

/**
 * Registers a local, in-person consent simulator only. This module never
 * creates a call, sends a message, records audio, or invokes an outbound
 * service. The browser's voice transcription endpoint is evidence input only.
 */
export function registerConsentOnboardingRoutes(
  app: Express,
  ports: ConsentOnboardingPorts
) {
  app.post(
    "/api/v1/seniors/:id/consent-onboarding/start",
    ports.requireAuth,
    ports.sensitive,
    handler(async (req, res) => {
      const user = req.authUser!;
      assertCoordinator(user);
      const senior = await ports.visibleSenior(user, req.params.id);
      if (!senior)
        throw new ConsentOnboardingHttpError(404, "Senior not found");
      const body = startBodySchema.parse(req.body ?? {});
      const language = normalizedLanguage(body.language ?? senior.language);
      const current = now();
      if (
        senior.status !== "active" ||
        (senior.pausedUntil && senior.pausedUntil > current)
      ) {
        throw new ConsentOnboardingHttpError(
          423,
          "Consent onboarding is paused while this senior is paused."
        );
      }
      const db = await getDb();
      if (!db)
        throw new ConsentOnboardingHttpError(
          503,
          "Consent service unavailable"
        );
      const session: ConsentOnboardingSession = {
        id: randomUUID(),
        seniorId: senior.id,
        familyId: senior.familyId,
        coordinatorOpenId: user.openId,
        reason: body.reason,
        language,
        status: "in_progress",
        step: 0,
        answers: [],
        startedAt: current,
        updatedAt: current,
        completedAt: null,
        pausedAt: null,
      };
      await db.transaction(async tx => {
        await tx.insert(consentOnboardingSessions).values(session);
        await tx.insert(activity).values({
          id: randomUUID(),
          familyId: senior.familyId,
          userId: user.id,
          action: "consent.onboarding.started",
          details: JSON.stringify({
            seniorId: senior.id,
            sessionId: session.id,
            language,
            mode: "local_in_person_simulator",
          }),
          createdAt: current,
        });
      });
      return res
        .status(201)
        .json(responseFor(session, consentFromSenior(senior), language));
    })
  );

  app.post(
    "/api/v1/consent-onboarding/:session/reply",
    ports.requireAuth,
    ports.sensitive,
    handler(async (req, res) => {
      const user = req.authUser!;
      assertCoordinator(user);
      const body: ReplyBody = replyBodySchema.parse(req.body ?? {});
      const db = await getDb();
      if (!db)
        throw new ConsentOnboardingHttpError(
          503,
          "Consent service unavailable"
        );
      const knownSession = (
        await db
          .select()
          .from(consentOnboardingSessions)
          .where(eq(consentOnboardingSessions.id, req.params.session))
          .limit(1)
      )[0];
      if (!knownSession || knownSession.coordinatorOpenId !== user.openId) {
        throw new ConsentOnboardingHttpError(404, "Consent session not found");
      }
      const visible = await ports.visibleSenior(user, knownSession.seniorId);
      if (!visible)
        throw new ConsentOnboardingHttpError(404, "Senior not found");

      const result: ReplyResult = await db.transaction(async tx => {
        const session = (
          await tx
            .select()
            .from(consentOnboardingSessions)
            .where(eq(consentOnboardingSessions.id, knownSession.id))
            .limit(1)
            .for("update")
        )[0];
        if (!session || session.coordinatorOpenId !== user.openId) {
          throw new ConsentOnboardingHttpError(
            404,
            "Consent session not found"
          );
        }
        const senior = (
          await tx
            .select()
            .from(seniors)
            .where(eq(seniors.id, session.seniorId))
            .limit(1)
            .for("update")
        )[0];
        if (!senior)
          throw new ConsentOnboardingHttpError(404, "Senior not found");
        const timestamp = now();
        const language = normalizedLanguage(session.language);
        const currentScope: ConsentScope | null =
          session.step < CONSENT_SCOPES.length
            ? CONSENT_SCOPES[session.step]
            : null;
        if (!currentScope || session.status !== "in_progress") {
          throw new ConsentOnboardingHttpError(
            409,
            "This consent session is already finished."
          );
        }
        if (
          senior.status !== "active" ||
          (senior.pausedUntil && senior.pausedUntil > timestamp)
        ) {
          const pausedSession: ConsentOnboardingSession = {
            ...session,
            status: "paused",
            pausedAt: timestamp,
            updatedAt: timestamp,
          };
          await tx
            .update(consentOnboardingSessions)
            .set({
              status: "paused",
              pausedAt: timestamp,
              updatedAt: timestamp,
            })
            .where(eq(consentOnboardingSessions.id, session.id));
          const evidence: ConsentEvidence = {
            prompt: currentScope,
            promptText: questionFor(language, currentScope),
            answer: "",
            decision: "unknown",
            channel: body.channel,
            answeredAt: timestamp.toISOString(),
            sessionId: session.id,
          };
          return {
            kind: "paused",
            session: pausedSession,
            consent: consentFromSenior(senior),
            decision: "unknown",
            evidence,
          };
        }
        if (body.prompt !== currentScope) {
          throw new ConsentOnboardingHttpError(
            409,
            "Reply to the current consent question."
          );
        }
        if (body.channel === "voice") {
          const voice = body.voiceEvidence!;
          if (
            senior.consent?.recordings !== true ||
            voice.sessionId !== session.id ||
            voice.prompt !== currentScope ||
            voice.language !== language ||
            voice.transcript.trim() !== body.answer.trim() ||
            !verifyConsentVoiceEvidence(
              { ...voice, transcribedAt: voice.transcribedAt.toISOString() },
              { userId: user.id, sessionId: session.id, prompt: currentScope, language, transcript: body.answer },
              timestamp.getTime()
            )
          ) {
            throw new ConsentOnboardingHttpError(
              400,
              "Voice evidence is invalid or expired. Record this question again."
            );
          }
        }
        const decision = classifyConsentAnswer(body.answer, language);
        const evidence: ConsentEvidence = {
          prompt: currentScope,
          promptText: questionFor(language, currentScope),
          answer: body.answer,
          decision,
          channel: body.channel as ReplyChannel,
          answeredAt: timestamp.toISOString(),
          sessionId: session.id,
          ...(body.channel === "voice" && body.voiceEvidence
            ? {
                voiceEvidence: {
                  ...body.voiceEvidence,
                  transcribedAt: body.voiceEvidence.transcribedAt.toISOString(),
                },
              }
            : {}),
        };
        const answers = [...session.answers, evidence];
        if (decision === "unknown") {
          const repeatedSession: ConsentOnboardingSession = {
            ...session,
            answers,
            updatedAt: timestamp,
          };
          await tx
            .update(consentOnboardingSessions)
            .set({ answers, updatedAt: timestamp })
            .where(eq(consentOnboardingSessions.id, session.id));
          return {
            kind: "repeat",
            session: repeatedSession,
            consent: consentFromSenior(senior),
            decision,
            evidence,
          };
        }

        const consent = nextConsent(senior.consent, currentScope, decision);
        const nextStep = session.step + 1;
        const completed = nextStep >= CONSENT_SCOPES.length;
        const updatedSession: ConsentOnboardingSession = {
          ...session,
          answers,
          step: nextStep,
          status: completed ? "completed" : "in_progress",
          updatedAt: timestamp,
          completedAt: completed ? timestamp : null,
          pausedAt: null,
        };
        await tx
          .update(seniors)
          .set({ consent })
          .where(eq(seniors.id, senior.id));
        await tx
          .update(consentOnboardingSessions)
          .set({
            answers,
            step: nextStep,
            status: updatedSession.status,
            updatedAt: timestamp,
            completedAt: updatedSession.completedAt,
            pausedAt: null,
          })
          .where(eq(consentOnboardingSessions.id, session.id));
        await tx.insert(seniorConsents).values({
          id: randomUUID(),
          seniorId: senior.id,
          scope: consent,
          givenBy: user.openId,
          evidence: evidenceText(evidence, session.reason),
          givenAt: timestamp,
          withdrawnAt: decision === "denied" ? timestamp : null,
        });
        await tx.insert(activity).values({
          id: randomUUID(),
          familyId: senior.familyId,
          userId: user.id,
          action: "consent.onboarding.answer.recorded",
          details: JSON.stringify({
            seniorId: senior.id,
            sessionId: session.id,
            prompt: currentScope,
            decision,
            channel: body.channel,
            answeredAt: timestamp.toISOString(),
          }),
          createdAt: timestamp,
        });
        return {
          kind: "accepted",
          session: updatedSession,
          consent,
          decision,
          evidence,
        };
      });

      if (result.kind === "paused") {
        return res.status(423).json({
          ...responseFor(
            result.session,
            result.consent,
            normalizedLanguage(result.session.language),
            result
          ),
          error: "Consent onboarding is paused while this senior is paused.",
        });
      }
      return res.json(
        responseFor(
          result.session,
          result.consent,
          normalizedLanguage(result.session.language),
          { ...result, answerAccepted: result.kind === "accepted" }
        )
      );
    })
  );
}
