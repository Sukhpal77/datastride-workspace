import type { RequestHandler } from "express";
import { fail } from "../errors/app-error.js";
import { actor, type RoutePolicy } from "../types/http.js";
export function authorize(policy: RoutePolicy): RequestHandler {
  return (_req, res, next) => {
    const user = actor(res);
    if (policy === "admin" && user.role !== "admin")
      fail(403, "FORBIDDEN", "Admin access required");
    if (policy === "editor" && user.role === "viewer")
      fail(403, "FORBIDDEN", "Editor access required");
    next();
  };
}
