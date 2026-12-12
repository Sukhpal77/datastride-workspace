import type { Express } from "express";
import type { ProtectedRoute, ControllerDependencies } from "../types/http.js";
import { sharingController } from "../controllers/sharing.controller.js";
export function registerSharingRoutes(
  app: Express,
  add: ProtectedRoute,
  deps: ControllerDependencies,
) {
  const s = sharingController(deps);
  add("get", "/documents/:id/grants", "session", s.grants);
  add(
    "put",
    "/documents/:id/grants/:subjectType/:subjectId",
    "session",
    s.grant,
  );
  add(
    "delete",
    "/documents/:id/grants/:subjectType/:subjectId",
    "session",
    s.revokeGrant,
  );
  add("get", "/documents/:id/links", "session", s.links);
  add("post", "/documents/:id/links", "session", s.createLink);
  add("delete", "/documents/:id/links/:linkId", "session", s.revokeLink);
  app.get("/api/public/links/:token", s.publicMetadata);
  app.get("/api/public/links/:token/content", s.publicContent);
}
