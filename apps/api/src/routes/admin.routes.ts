import type { ProtectedRoute, ControllerDependencies } from "../types/http.js";
import { adminController } from "../controllers/admin.controller.js";
export function registerAdminRoutes(
  add: ProtectedRoute,
  deps: ControllerDependencies,
) {
  const admin = adminController(deps);
  add("get", "/users", "editor", admin.users);
  add("patch", "/users/:id/role", "admin", admin.role);
  add("get", "/groups", "editor", admin.groups);
  add("post", "/groups", "admin", admin.createGroup);
  add("patch", "/groups/:id", "admin", admin.renameGroup);
  add("delete", "/groups/:id", "admin", admin.deleteGroup);
  add("put", "/groups/:id/members/:userId", "admin", admin.member);
  add("delete", "/groups/:id/members/:userId", "admin", admin.member);
}
