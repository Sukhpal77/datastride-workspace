import express from "express";
import request from "supertest";
import { it, expect, vi, afterEach } from "vitest";
import { requestContext } from "../../../apps/api/src/middleware/request-context.js";
import { errorHandler } from "../../../apps/api/src/middleware/error-handler.js";
import { AppError } from "../../../apps/api/src/errors/app-error.js";
import { logger } from "../../../apps/api/src/utilities/logger.js";
afterEach(() => vi.restoreAllMocks());
it("preserves the error contract and correlates requests without logging raw error text", async () => {
  const logs = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(logger, "info").mockImplementation(() => {});
  const app = express();
  app.use(requestContext);
  app.get("/failure", () => {
    throw new Error("private-token-value");
  });
  app.use(errorHandler);
  const result = await request(app).get("/failure");
  expect(result.status).toBe(500);
  expect(result.body.error).toMatchObject({
    code: "INTERNAL_ERROR",
    message: "Unexpected error",
  });
  expect(result.body.error.requestId).toBe(result.headers["x-request-id"]);
  expect(JSON.stringify(logs.mock.calls)).not.toContain("private-token-value");
});
it("formats expected errors and malformed JSON consistently", async () => {
  vi.spyOn(logger, "info").mockImplementation(() => {});
  const app = express();
  app.use(requestContext, express.json());
  app.get("/denied", () => {
    throw new AppError(403, "FORBIDDEN", "This action is not permitted");
  });
  app.post("/json", (_req, res) => res.sendStatus(204));
  app.use(errorHandler);
  expect((await request(app).get("/denied")).body.error.code).toBe("FORBIDDEN");
  const bad = await request(app)
    .post("/json")
    .set("Content-Type", "application/json")
    .send("{");
  expect(bad.status).toBe(400);
  expect(bad.body.error.code).toBe("INVALID_JSON");
});
