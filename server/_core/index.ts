/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import "dotenv/config";
import express from "express";
import { sql } from "drizzle-orm";
import { registerVoiceRoutes } from "../voice";
import { randomUUID } from "node:crypto";
import { startJobWorker } from "../domain/jobs";
import { registerAdminRoutes, initAdminData } from "../admin";
import { registerCareRoutes } from "../care";
import { createServer } from "http";
import { getDb } from "../db";
import {
  prepareStartupReadiness,
  startWorkerWhenReady,
} from "../startup-readiness";
import { publicPlatformScript } from "./publicConfig";
import { serveStatic, setupVite } from "./vite";
import { registerRestRoutes } from "../rest";
import { migrateDatabase, seedIfEmpty } from "../bootstrap";
import { CREDIT } from "../../shared/credits";

async function startServer() {
  console.info(CREDIT.line);
  const readiness = await prepareStartupReadiness({
    isProduction: process.env.NODE_ENV === "production",
    databaseUrl: process.env.DATABASE_URL,
    getDatabase: getDb,
    checkConnection: async database => {
      await database.execute(sql`SELECT 1`);
    },
    migrate: migrateDatabase,
    bootstrap: async () => {
      if (process.env.KAALAJI_AUTO_SEED !== "false") await seedIfEmpty();
      if (!(await initAdminData()))
        throw new Error("Admin bootstrap incomplete");
    },
  });
  const app = express();
  const server = createServer(app);
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    res.setHeader("X-Built-By", CREDIT.name);
    res.setHeader("X-Request-ID", randomUUID());
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    if (req.path.startsWith("/api/"))
      res.setHeader("Cache-Control", "no-store");
    if (
      !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
      req.headers["sec-fetch-site"] === "cross-site"
    )
      return res
        .status(403)
        .json({ error: "Cross-site form submission is not permitted" });
    next();
  });
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "8mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.get("/api/live", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/health", async (_req, res) => {
    if (!readiness.ready) return res.status(503).json({ status: "not_ready" });
    try {
      await readiness.database.execute(sql`SELECT 1`);
      return res.json({ status: "ok" });
    } catch {
      return res.status(503).json({ status: "not_ready" });
    }
  });
  app.get("/api/platform/config.js", (_req, res) => {
    res
      .set("Cache-Control", "no-store")
      .type("application/javascript")
      .send(publicPlatformScript());
  });
  registerRestRoutes(app);
  registerAdminRoutes(app);
  registerCareRoutes(app);
  registerVoiceRoutes(app);
  const stopWorker = startWorkerWhenReady(readiness, startJobWorker);
  let closing = false;
  const shutdown = () => {
    if (closing) return;
    closing = true;
    stopWorker?.();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 15000).unref();
  };
  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = Number(process.env.PORT || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Invalid PORT");
  server.on("error", error => {
    console.error("Server failed:", error.message);
    process.exit(1);
  });
  server.listen(port, "0.0.0.0", () =>
    console.log(`Server listening on port ${port}`)
  );
}

startServer().catch(error => {
  console.error("Server startup failed", {
    name: error instanceof Error ? error.name : "UnknownError",
  });
  process.exit(1);
});
