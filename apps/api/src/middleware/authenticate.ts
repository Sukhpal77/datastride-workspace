import type { RequestHandler } from "express";
import type { AuthService } from "../services/auth.service.js";
export function authenticate(auth: AuthService): RequestHandler {
  return async (req, res, next) => {
    Object.assign(res.locals, await auth.authenticate(req.cookies.ds_session));
    next();
  };
}
