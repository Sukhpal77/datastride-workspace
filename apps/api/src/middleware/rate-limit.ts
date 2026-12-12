import { rateLimit } from "express-rate-limit";
import { AppError } from "../errors/app-error.js";
export const apiLimiter = () =>
  rateLimit({
    windowMs: 60000,
    limit: 600,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new AppError(429, "RATE_LIMIT", "Too many requests")),
  });
export const loginLimiter = () =>
  rateLimit({
    windowMs: 900000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new AppError(429, "RATE_LIMIT", "Too many login attempts")),
  });
