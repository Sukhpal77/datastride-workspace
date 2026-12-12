import type { Express } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { csrf } from "../middleware/csrf.js";
import type {
  ControllerDependencies,
  ProtectedRoute,
  RegisteredRoute,
} from "../types/http.js";
import { registerAuthRoutes } from "./auth.routes.js";
import { registerDocumentRoutes } from "./document.routes.js";
import { registerSharingRoutes } from "./sharing.routes.js";
import { registerAdminRoutes } from "./admin.routes.js";
import { registerHealthRoutes } from "./health.routes.js";
export function registerRoutes(app: Express, deps: ControllerDependencies) {
  const routes: RegisteredRoute[] = [];
  const auth = authenticate(deps.services.auth),
    csrfCheck = csrf(deps.config.APP_ORIGIN);
  const add: ProtectedRoute = (method, path, policy, handler) => {
    routes.push({ method, path, policy });
    app[method]("/api" + path, auth, csrfCheck, authorize(policy), handler);
  };
  registerAuthRoutes(app, add, deps);
  registerDocumentRoutes(add, deps);
  registerSharingRoutes(app, add, deps);
  registerAdminRoutes(add, deps);
  registerHealthRoutes(app, deps);
  return routes;
}
