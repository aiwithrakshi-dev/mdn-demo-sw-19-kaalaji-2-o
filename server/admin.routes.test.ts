/*! Kaalaji · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import type { Express, Request, Response } from "express";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("./db", () => ({ getDb: vi.fn() }));

import { getDb } from "./db";
import { registerAdminRoutes } from "./admin";
import { families, users, vendors } from "../drizzle/schema";

type RouteHandler = (req: Request, res: Response) => void;
type CapturedRoutes = Map<string, RouteHandler>;
type Role = "platform_admin" | "coordinator_lead" | "coordinator";

function routeHandlers(): CapturedRoutes {
  const routes: CapturedRoutes = new Map();
  const register =
    (method: string) => (path: string, handler: RouteHandler) => {
      routes.set(`${method} ${path}`, handler);
    };
  const app = {
    get: register("GET"),
    post: register("POST"),
    patch: register("PATCH"),
    put: register("PUT"),
    delete: register("DELETE"),
  };
  registerAdminRoutes(app as unknown as Express);
  return routes;
}

function mockDatabase(options: { vendorExists?: boolean } = {}) {
  const rowsFor = (table: unknown) => {
    if (table === users)
      return [{ openId: "coordinator-1", appRole: "coordinator" }];
    if (table === families)
      return [{ id: "family-1", name: "Family", plan: "demo" }];
    if (table === vendors)
      return options.vendorExists === false ? [] : [{ id: "vendor-1" }];
    return [];
  };
  const select = vi.fn(() => {
    let table: unknown;
    const builder = {
      from(value: unknown) {
        table = value;
        return this;
      },
      where() {
        return this;
      },
      orderBy() {
        return this;
      },
      limit() {
        return this;
      },
      for() {
        return this;
      },
      then(
        resolve: (value: unknown) => unknown,
        reject: (reason: unknown) => unknown
      ) {
        return Promise.resolve(rowsFor(table)).then(resolve, reject);
      },
    };
    return builder;
  });
  const updateWhere = vi.fn().mockResolvedValue([{ affectedRows: 1 }]);
  const update = vi.fn(() => ({
    set: vi.fn(() => ({ where: updateWhere })),
  }));
  const transaction = vi.fn(
    async (callback: (tx: unknown) => Promise<unknown>) => callback(db)
  );
  const db = { select, update, transaction };
  return { db, select, update, updateWhere, transaction };
}

async function invoke(
  routes: CapturedRoutes,
  method: string,
  path: string,
  role: Role | undefined,
  options: { params?: Record<string, string>; body?: unknown } = {}
) {
  const handler = routes.get(`${method} ${path}`);
  if (!handler) throw new Error(`Route not registered: ${method} ${path}`);
  let statusCode = 200;
  return new Promise<{ status: number; body: unknown }>(resolve => {
    const res = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(body: unknown) {
        resolve({ status: statusCode, body });
        return this;
      },
    } as unknown as Response;
    const req = {
      params: options.params ?? {},
      body: options.body ?? {},
      authUser: role
        ? { appRole: role, role: "user", id: 41, openId: "actor-1" }
        : undefined,
    } as unknown as Request;
    handler(req, res);
  });
}

function injectDatabase(db: unknown) {
  vi.mocked(getDb).mockResolvedValue(db as never);
}

afterEach(() => vi.clearAllMocks());

describe("admin coordinator and vendor route authorization", () => {
  it("allows only coordinator leads to read coordinator assignment data", async () => {
    const { db } = mockDatabase();
    injectDatabase(db);
    const routes = routeHandlers();
    const path = "/api/v1/admin/coordinators";

    expect((await invoke(routes, "GET", path, "platform_admin")).status).toBe(
      403
    );
    expect((await invoke(routes, "GET", path, "coordinator")).status).toBe(403);
    expect((await invoke(routes, "GET", path, "coordinator_lead")).status).toBe(
      200
    );
  });

  it("allows coordinator leads and coordinators to read vendors, but not platform admins", async () => {
    const { db } = mockDatabase();
    injectDatabase(db);
    const routes = routeHandlers();
    const path = "/api/v1/admin/vendors";

    expect((await invoke(routes, "GET", path, "platform_admin")).status).toBe(
      403
    );
    expect((await invoke(routes, "GET", path, "coordinator")).status).toBe(200);
    expect((await invoke(routes, "GET", path, "coordinator_lead")).status).toBe(
      200
    );
  });

  it.each([
    ["PATCH", "/api/v1/admin/coordinators/:openId/families"],
    ["PUT", "/api/v1/admin/coordinators/:openId/families"],
    ["PATCH", "/api/v1/admin/assignments/:openId"],
  ])(
    "restricts assignment alias %s %s to coordinator leads and wraps writes in a transaction",
    async (method, path) => {
      const { db, transaction } = mockDatabase();
      injectDatabase(db);
      const routes = routeHandlers();
      const request = {
        params: { openId: "coordinator-1" },
        body: { familyIds: ["family-1"] },
      };

      expect(
        (await invoke(routes, method, path, "platform_admin", request)).status
      ).toBe(403);
      expect(
        (await invoke(routes, method, path, "coordinator", request)).status
      ).toBe(403);
      expect(transaction).not.toHaveBeenCalled();
      expect(
        (await invoke(routes, method, path, "coordinator_lead", request)).status
      ).toBe(200);
      expect(transaction).toHaveBeenCalledTimes(1);
    }
  );

  it("restricts vendor verification to leads and returns 404 for an unknown vendor", async () => {
    const existing = mockDatabase();
    injectDatabase(existing.db);
    const routes = routeHandlers();
    const path = "/api/v1/admin/vendors/:id/verify";
    const request = { params: { id: "vendor-1" }, body: { verified: true } };

    expect(
      (await invoke(routes, "PATCH", path, "platform_admin", request)).status
    ).toBe(403);
    expect(
      (await invoke(routes, "PATCH", path, "coordinator", request)).status
    ).toBe(403);
    expect(
      (await invoke(routes, "PATCH", path, "coordinator_lead", request)).status
    ).toBe(200);
    expect(existing.transaction).toHaveBeenCalledTimes(1);
    expect(existing.update).toHaveBeenCalledTimes(1);

    const missing = mockDatabase({ vendorExists: false });
    injectDatabase(missing.db);
    const missingRoutes = routeHandlers();
    const response = await invoke(
      missingRoutes,
      "PATCH",
      path,
      "coordinator_lead",
      request
    );
    expect(response.status).toBe(404);
    expect(missing.update).not.toHaveBeenCalled();
  });
});
