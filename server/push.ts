/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import type {
  Express,
  NextFunction,
  Request,
  RequestHandler,
  Response,
} from "express";
import { createHash, randomUUID } from "node:crypto";
import { isIP } from "node:net";
import { and, eq } from "drizzle-orm";
import * as webpush from "web-push";
import type { PushSubscription as WebPushSubscription } from "web-push";
import { z } from "zod";
import type { User } from "../drizzle/schema";
import { pushSettings, pushSubscriptions } from "../drizzle/push-schema";
import { getDb } from "./db";

const PUSH_PROVIDER_HOSTS = new Set([
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "web.push.apple.com",
]);
const PUSH_SETTINGS_ID = "default";
const DEFAULT_PUSH_SUBJECT = "mailto:push@kaalaji.local";

type PushDatabase = NonNullable<Awaited<ReturnType<typeof getDb>>>;
type PushSubscriptionJSON = {
  endpoint: string;
  expirationTime?: number | null;
  keys: { p256dh: string; auth: string };
};

type VapidSettings = {
  publicKey: string;
  privateKey: string;
  subject: string;
};

export type PushPayload = {
  title: string;
  body: string;
  url?: string;
  [key: string]: unknown;
};

export type PushSendFailure = {
  statusCode?: number;
  message: string;
};

export type PushSendResult = {
  attempted: number;
  accepted: number;
  failures: PushSendFailure[];
};

export type PushProviderSender = (
  subscription: WebPushSubscription,
  serializedPayload: string
) => Promise<unknown>;

export type PushSubscriptionDeliveryResult =
  | { kind: "missing_subscription" }
  | { kind: "accepted_by_provider" }
  | { kind: "rejected"; statusCode?: number; errorName: string };

export type PushRouteDependencies = {
  /** Parent-owned session/auth middleware. It must call next() for an authenticated request. */
  authMiddleware: RequestHandler;
  /** Parent-owned request-to-user lookup, run after authMiddleware. */
  getUser: (
    req: Request
  ) => User | null | undefined | Promise<User | null | undefined>;
  /** Optional injection for focused tests; production uses the shared lazy database. */
  db?: PushDatabase;
};

export class PushRouteError extends Error {
  constructor(
    message: string,
    readonly status = 400
  ) {
    super(message);
    this.name = "PushRouteError";
  }
}

const subscriptionSchema = z
  .object({
    endpoint: z.string().trim().min(1).max(2048),
    expirationTime: z.number().int().nonnegative().nullable().optional(),
    keys: z
      .object({
        p256dh: z
          .string()
          .regex(/^[A-Za-z0-9_-]+$/)
          .max(512),
        auth: z
          .string()
          .regex(/^[A-Za-z0-9_-]+$/)
          .max(512),
      })
      .strict(),
  })
  .strict();

const endpointFromAuthority = (value: string): string | null => {
  const schemeIndex = value.indexOf("://");
  if (schemeIndex < 0) return null;
  const authorityStart = schemeIndex + 3;
  const remainder = value.slice(authorityStart);
  const authorityEnd = remainder.search(/[/?#]/u);
  const authority = remainder.slice(
    0,
    authorityEnd === -1 ? remainder.length : authorityEnd
  );
  return authority || null;
};

/** Pure endpoint policy used before storing a browser-controlled push endpoint. */
export function isAllowedPushEndpoint(value: string): boolean {
  try {
    const parsed = new URL(value);
    const authority = endpointFromAuthority(value);
    if (
      parsed.protocol !== "https:" ||
      !authority ||
      authority.includes("@") ||
      authority.includes(":") ||
      parsed.username ||
      parsed.password ||
      parsed.port ||
      isIP(parsed.hostname) !== 0
    ) {
      return false;
    }
    return PUSH_PROVIDER_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/** Validate and normalize the endpoint while retaining no user-controlled host outside the allowlist. */
export function validatePushEndpoint(value: unknown): string {
  if (typeof value !== "string" || !isAllowedPushEndpoint(value)) {
    throw new PushRouteError(
      "Push endpoint must be an HTTPS endpoint from an approved push provider"
    );
  }
  return new URL(value).toString();
}

/** Pure subscription parser shared by the HTTP route and tests. */
export function parsePushSubscription(value: unknown): PushSubscriptionJSON {
  const parsed = subscriptionSchema.safeParse(value);
  if (!parsed.success) {
    throw new PushRouteError("Invalid push subscription");
  }
  return {
    endpoint: validatePushEndpoint(parsed.data.endpoint),
    ...(parsed.data.expirationTime === undefined
      ? {}
      : { expirationTime: parsed.data.expirationTime }),
    keys: parsed.data.keys,
  };
}

export function endpointHash(endpoint: string): string {
  return createHash("sha256").update(endpoint).digest("hex");
}

function subjectFromEnvironment(): string {
  const configured = process.env.VAPID_SUBJECT?.trim();
  return configured || DEFAULT_PUSH_SUBJECT;
}

let configuredDatabase: PushDatabase | undefined;
let vapidSettingsCache: VapidSettings | undefined;

async function database(override?: PushDatabase): Promise<PushDatabase> {
  const db = override ?? configuredDatabase ?? (await getDb());
  if (!db) throw new PushRouteError("Database unavailable", 503);
  return db;
}

async function loadOrCreateVapidSettings(
  db: PushDatabase
): Promise<VapidSettings> {
  if (vapidSettingsCache) return vapidSettingsCache;

  const existing = await db
    .select()
    .from(pushSettings)
    .where(eq(pushSettings.id, PUSH_SETTINGS_ID))
    .limit(1);
  if (existing[0]) {
    vapidSettingsCache = {
      publicKey: existing[0].vapidPublicKey,
      privateKey: existing[0].vapidPrivateKey,
      subject: existing[0].subject,
    };
    return vapidSettingsCache;
  }

  // This is the first and only key-generation write. It happens lazily after the migration exists.
  const generated = webpush.generateVAPIDKeys();
  const candidate: VapidSettings = {
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    subject: subjectFromEnvironment(),
  };
  try {
    await db.insert(pushSettings).values({
      id: PUSH_SETTINGS_ID,
      vapidPublicKey: candidate.publicKey,
      vapidPrivateKey: candidate.privateKey,
      subject: candidate.subject,
    });
    vapidSettingsCache = candidate;
    return candidate;
  } catch (error) {
    // Another process may have initialized the singleton between our SELECT and INSERT.
    const concurrent = await db
      .select()
      .from(pushSettings)
      .where(eq(pushSettings.id, PUSH_SETTINGS_ID))
      .limit(1);
    if (!concurrent[0]) throw error;
    vapidSettingsCache = {
      publicKey: concurrent[0].vapidPublicKey,
      privateKey: concurrent[0].vapidPrivateKey,
      subject: concurrent[0].subject,
    };
    return vapidSettingsCache;
  }
}

async function configureWebPush(db: PushDatabase): Promise<VapidSettings> {
  const settings = await loadOrCreateVapidSettings(db);
  webpush.setVapidDetails(
    settings.subject,
    settings.publicKey,
    settings.privateKey
  );
  return settings;
}

function publicError(error: unknown): { message: string; status: number } {
  if (error instanceof PushRouteError)
    return { message: error.message, status: error.status };
  if (error instanceof z.ZodError)
    return { message: "Invalid request", status: 400 };
  return { message: "Push request failed", status: 500 };
}

function handle(
  fn: (req: Request, res: Response) => Promise<unknown>
): RequestHandler {
  return (req, res, next) => {
    fn(req, res).catch(error => {
      if (res.headersSent) return next(error);
      const result = publicError(error);
      res.status(result.status).json({ error: result.message });
    });
  };
}

function userMiddleware(dependencies: PushRouteDependencies): RequestHandler {
  return async (req, res, next) => {
    try {
      const user = await dependencies.getUser(req);
      if (!user) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

function authenticatedUser(
  dependencies: PushRouteDependencies,
  req: Request
): Promise<User> {
  return Promise.resolve(dependencies.getUser(req)).then(user => {
    if (!user) throw new PushRouteError("Authentication required", 401);
    return user;
  });
}

function requestEndpoint(req: Request): string {
  const candidate =
    typeof req.body?.endpoint === "string"
      ? req.body.endpoint
      : typeof req.query.endpoint === "string"
        ? req.query.endpoint
        : undefined;
  return validatePushEndpoint(candidate);
}

async function sendToRows(
  db: PushDatabase,
  rows: Array<{ endpoint: string; subscriptionJSON: unknown }>,
  payload: PushPayload
): Promise<PushSendResult> {
  await configureWebPush(db);
  const serialized = JSON.stringify(payload);
  const results = await Promise.all(
    rows.map(async row => {
      try {
        const subscription = parsePushSubscription(
          row.subscriptionJSON
        ) as WebPushSubscription;
        await webpush.sendNotification(subscription, serialized);
        return { accepted: true as const };
      } catch (error) {
        const candidate = error as { statusCode?: unknown; message?: unknown };
        return {
          accepted: false as const,
          failure: {
            statusCode:
              typeof candidate.statusCode === "number"
                ? candidate.statusCode
                : undefined,
            message:
              typeof candidate.message === "string"
                ? candidate.message
                : "Push provider rejected the request",
          },
        };
      }
    })
  );
  const failures = results.flatMap(result =>
    result.accepted ? [] : [result.failure]
  );
  return {
    attempted: rows.length,
    accepted: rows.length - failures.length,
    failures,
  };
}

/** Send a real provider request to every subscription currently owned by the user. */
export async function sendUserPush(
  userId: number,
  payload: PushPayload
): Promise<PushSendResult> {
  if (!Number.isInteger(userId) || userId < 1)
    throw new PushRouteError("Invalid user id", 400);
  if (!payload || typeof payload !== "object")
    throw new PushRouteError("Invalid push payload", 400);
  const db = await database();
  const rows = await db
    .select({
      endpoint: pushSubscriptions.endpoint,
      subscriptionJSON: pushSubscriptions.subscriptionJSON,
    })
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.userId, userId));
  return sendToRows(db, rows, payload);
}

/** Send to exactly one still-owned subscription; provider acceptance is not device delivery. */
export async function sendPushToSubscription(
  userId: number,
  subscriptionId: string,
  payload: PushPayload,
  sender?: PushProviderSender
): Promise<PushSubscriptionDeliveryResult> {
  if (!Number.isInteger(userId) || userId < 1)
    throw new PushRouteError("Invalid user id", 400);
  if (
    typeof subscriptionId !== "string" ||
    subscriptionId.length < 1 ||
    subscriptionId.length > 64
  )
    throw new PushRouteError("Invalid subscription id", 400);
  if (!payload || typeof payload !== "object")
    throw new PushRouteError("Invalid push payload", 400);

  const db = await database();
  const row = (
    await db
      .select({ subscriptionJSON: pushSubscriptions.subscriptionJSON })
      .from(pushSubscriptions)
      .where(
        and(
          eq(pushSubscriptions.id, subscriptionId),
          eq(pushSubscriptions.userId, userId)
        )
      )
      .limit(1)
  )[0];
  if (!row) return { kind: "missing_subscription" };

  let subscription: WebPushSubscription;
  try {
    subscription = parsePushSubscription(
      row.subscriptionJSON
    ) as WebPushSubscription;
  } catch {
    return {
      kind: "rejected",
      statusCode: 400,
      errorName: "InvalidSubscription",
    };
  }
  if (!sender) await configureWebPush(db);
  try {
    const transport =
      sender ??
      ((target, serialized) => webpush.sendNotification(target, serialized));
    await transport(subscription, JSON.stringify(payload));
    return { kind: "accepted_by_provider" };
  } catch (error) {
    const candidate = error as {
      statusCode?: unknown;
      name?: unknown;
    };
    return {
      kind: "rejected",
      ...(typeof candidate.statusCode === "number"
        ? { statusCode: candidate.statusCode }
        : {}),
      errorName:
        typeof candidate.name === "string"
          ? candidate.name.slice(0, 80)
          : "Error",
    };
  }
}

export function registerPushRoutes(
  app: Express,
  dependencies: PushRouteDependencies
): void {
  configuredDatabase = dependencies.db;

  app.get(
    "/api/v1/push/key",
    handle(async (_req, res) => {
      const db = await database(dependencies.db);
      const settings = await configureWebPush(db);
      // Deliberately return only the public half of the generated key pair.
      return res.json({ publicKey: settings.publicKey });
    })
  );

  const requireUser = userMiddleware(dependencies);

  app.post(
    "/api/v1/push/subscriptions",
    dependencies.authMiddleware,
    requireUser,
    handle(async (req, res) => {
      const user = await authenticatedUser(dependencies, req);
      const subscription = parsePushSubscription(req.body);
      const db = await database(dependencies.db);
      const now = new Date();
      const existing = (
        await db
          .select()
          .from(pushSubscriptions)
          .where(
            eq(
              pushSubscriptions.endpointHash,
              endpointHash(subscription.endpoint)
            )
          )
          .limit(1)
      )[0];
      if (existing && existing.userId !== user.id)
        throw new PushRouteError(
          "This subscription belongs to another account. Unsubscribe on that account first.",
          409
        );
      await db
        .insert(pushSubscriptions)
        .values({
          id: randomUUID(),
          userId: user.id,
          endpoint: subscription.endpoint,
          endpointHash: endpointHash(subscription.endpoint),
          subscriptionJSON: subscription,
          createdAt: now,
          updatedAt: now,
        })
        .onDuplicateKeyUpdate({
          set: {
            userId: user.id,
            endpoint: subscription.endpoint,
            subscriptionJSON: subscription,
            updatedAt: now,
          },
        });
      return res.status(201).json({ ok: true });
    })
  );

  app.delete(
    "/api/v1/push/subscriptions",
    dependencies.authMiddleware,
    requireUser,
    handle(async (req, res) => {
      const user = await authenticatedUser(dependencies, req);
      const endpoint = requestEndpoint(req);
      const db = await database(dependencies.db);
      await db
        .delete(pushSubscriptions)
        .where(
          and(
            eq(pushSubscriptions.userId, user.id),
            eq(pushSubscriptions.endpointHash, endpointHash(endpoint))
          )
        );
      return res.json({ ok: true });
    })
  );

  app.post(
    "/api/v1/push/test",
    dependencies.authMiddleware,
    requireUser,
    handle(async (req, res) => {
      const user = await authenticatedUser(dependencies, req);
      const result = await sendUserPushForDatabase(
        user.id,
        {
          title: "Kaalaji push test",
          body: "This notification was accepted by the push provider for this account.",
          url: "/app",
        },
        dependencies.db
      );
      if (result.attempted === 0) {
        return res.status(404).json({
          error: "No push subscription is registered for this account",
        });
      }
      if (result.accepted === 0) {
        return res
          .status(502)
          .json({ error: "The push provider rejected the test notification" });
      }
      // Provider acceptance is the only claim made here; delivery is not observable by this API.
      return res.json({
        ok: true,
        attempted: result.attempted,
        accepted: result.accepted,
      });
    })
  );
}

async function sendUserPushForDatabase(
  userId: number,
  payload: PushPayload,
  dbOverride?: PushDatabase
): Promise<PushSendResult> {
  const db = await database(dbOverride);
  const rows = await db
    .select({
      endpoint: pushSubscriptions.endpoint,
      subscriptionJSON: pushSubscriptions.subscriptionJSON,
    })
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.userId, userId));
  return sendToRows(db, rows, payload);
}
