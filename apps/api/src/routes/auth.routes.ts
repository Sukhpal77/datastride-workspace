import type { Express } from "express";
import type { ProtectedRoute, ControllerDependencies } from "../types/http.js";
import { authController } from "../controllers/auth.controller.js";
import { loginLimiter } from "../middleware/rate-limit.js";
import { checkOrigin } from "../middleware/csrf.js";
export function registerAuthRoutes(
  app: Express,
  add: ProtectedRoute,
  deps: ControllerDependencies,
) {
  const a = authController(deps);
  app.post(
    "/api/auth/login",
    loginLimiter(),
    checkOrigin(deps.config.APP_ORIGIN),
    a.login,
  );
  add("post", "/auth/logout", "session", a.logout);
  add("get", "/auth/me", "session", a.current);
}
