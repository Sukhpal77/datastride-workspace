import cookieParser from "cookie-parser";
import express from "express";
import path from "node:path";
import { bootstrap } from "./bootstrap.js";
import type { Database } from "./config/database.js";
import { securityHeaders } from "./config/security.js";
import { fail } from "./errors/app-error.js";
import { errorHandler } from "./middleware/error-handler.js";
import { apiLimiter } from "./middleware/rate-limit.js";
import { requestContext } from "./middleware/request-context.js";
import { registerRoutes } from "./routes/index.js";
export function createApp(db: Database) {
  const app = express(),
    application = bootstrap(db);
  app.disable("x-powered-by");
  app.use(
    requestContext,
    securityHeaders(db.cfg.APP_ORIGIN),
    express.json({ limit: "32kb" }),
    cookieParser(),
  );
  app.use("/api", apiLimiter());
  const routes = registerRoutes(app, { ...application, config: db.cfg });
  app.use("/api", () => fail(404, "NOT_FOUND", "Route not found"));
  app.use(express.static(path.resolve("dist/web"), { index: false }));
  app.get("/{*path}", (_req, res, next) => {
    res.sendFile(path.resolve("dist/web/index.html"), (error) => {
      if (error) next(error);
    });
  });
  app.use(errorHandler);
  return { app, ...application, routes };
}
