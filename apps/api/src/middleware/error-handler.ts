import type { ErrorRequestHandler } from "express";
import { MongoServerError } from "mongodb";
import multer from "multer";
import { ZodError } from "zod";
import { AppError } from "../errors/app-error.js";
import { logger } from "../utilities/logger.js";
export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (res.headersSent) {
    res.destroy();
    return;
  }
  let status = 500,
    code = "INTERNAL_ERROR",
    message = "Unexpected error",
    fieldErrors: unknown;
  const type =
    typeof error === "object" && error !== null
      ? "type" in error
        ? error.type
        : undefined
      : undefined;
  if (error instanceof AppError) ({ status, code, message } = error);
  else if (error instanceof ZodError) {
    status = 400;
    code = "VALIDATION";
    message = "Check the submitted values";
    fieldErrors = error.flatten();
  } else if (error instanceof multer.MulterError) {
    status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    code = error.code;
    message =
      status === 413 ? "Maximum file size is 5 MiB" : "Upload exactly one file";
  } else if (error instanceof MongoServerError && error.code === 11000) {
    status = 409;
    code = "DUPLICATE";
    message = "This record already exists";
  } else if (type === "entity.too.large") {
    status = 413;
    code = "REQUEST_SIZE";
    message = "Request too large";
  } else if (type === "entity.parse.failed") {
    status = 400;
    code = "INVALID_JSON";
    message = "Invalid JSON";
  }
  if (status >= 500)
    logger.error("request_error", {
      requestId: res.locals.requestId,
      errorType: error instanceof Error ? error.name : "unknown",
    });
  res.status(status).json({
    error: { code, message, fieldErrors, requestId: res.locals.requestId },
  });
};
