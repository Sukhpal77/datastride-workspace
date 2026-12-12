import type { RequestHandler, Response } from "express";
import type { Application } from "../bootstrap.js";
import type { Config } from "../config/environment.js";
import { fail } from "../errors/app-error.js";
import type { Session } from "../models/index.js";
import type { Actor } from "./actor.js";
export interface ControllerDependencies extends Application {
  config: Config;
}
export const actor = (res: Response): Actor => {
  const value = res.locals.actor as Actor | undefined;
  if (!value) return fail(401, "UNAUTHENTICATED", "Please sign in");
  return value;
};
export const session = (res: Response): Session => {
  const value = res.locals.session as Session | undefined;
  if (!value) return fail(401, "UNAUTHENTICATED", "Please sign in");
  return value;
};
export type Controllers = Record<string, RequestHandler>;
export type RoutePolicy = "session" | "editor" | "admin";
export type HttpMethod = "get" | "post" | "put" | "patch" | "delete";
export interface RegisteredRoute {
  method: HttpMethod;
  path: string;
  policy: RoutePolicy;
}
export type ProtectedRoute = (
  method: HttpMethod,
  path: string,
  policy: RoutePolicy,
  handler: RequestHandler,
) => void;
