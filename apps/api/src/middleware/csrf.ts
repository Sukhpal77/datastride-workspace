import type { RequestHandler } from "express";
import { fail } from "../errors/app-error.js";
import { session } from "../types/http.js";
import { constantTimeEqual } from "../utilities/crypto.js";
export function checkOrigin(origin: string): RequestHandler {
  return (req, _res, next) => {
    if (req.get("origin") !== origin)
      fail(403, "CSRF", "Request origin is not allowed");
    next();
  };
}
export function csrf(origin: string): RequestHandler {
  return (req, res, next) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      if (req.get("origin") !== origin)
        fail(403, "CSRF", "Request origin is not allowed");
      const value = req.get("x-csrf-token");
      if (!value || !constantTimeEqual(value, session(res).csrfToken))
        fail(403, "CSRF", "Invalid CSRF token");
    }
    next();
  };
}
