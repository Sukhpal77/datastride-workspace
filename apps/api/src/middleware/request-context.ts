import type { RequestHandler } from "express";
import { randomUUID } from "node:crypto";
import { logger } from "../utilities/logger.js";
export const requestContext: RequestHandler = (_req, res, next) => {
  const start = performance.now();
  res.locals.requestId = randomUUID();
  res.setHeader("X-Request-Id", res.locals.requestId);
  res.setHeader("Cache-Control", "no-store");
  res.on("finish", () =>
    logger.info("request_finished", {
      requestId: res.locals.requestId,
      status: res.statusCode,
      durationMs: Math.round(performance.now() - start),
    }),
  );
  next();
};
