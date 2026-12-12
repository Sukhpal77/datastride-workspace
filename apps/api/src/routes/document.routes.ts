import type { ProtectedRoute, ControllerDependencies } from "../types/http.js";
import { documentController } from "../controllers/document.controller.js";
import { uploadController } from "../controllers/upload.controller.js";
export function registerDocumentRoutes(
  add: ProtectedRoute,
  deps: ControllerDependencies,
) {
  const d = documentController(deps),
    upload = uploadController(deps);
  add("get", "/documents", "session", d.list);
  add("post", "/documents", "editor", upload);
  add("post", "/documents/:id/versions", "editor", upload);
  add("get", "/documents/:id", "session", d.details);
  add("get", "/documents/:id/content", "session", d.content);
  add("get", "/documents/:id/versions", "session", d.versions);
  add(
    "get",
    "/documents/:id/versions/:versionId/content",
    "session",
    d.versionContent,
  );
  add("delete", "/documents/:id", "session", d.trash);
  add("post", "/documents/:id/restore", "session", d.restore);
  add("delete", "/documents/:id/permanent", "session", d.purge);
  add("get", "/operations/:id", "session", d.operation);
}
