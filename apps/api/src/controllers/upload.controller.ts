import type { RequestHandler } from "express";
import { fail } from "../errors/app-error.js";
import { receiveFile } from "../middleware/multipart.js";
import { actor, type ControllerDependencies } from "../types/http.js";
import { oid } from "../utilities/ids.js";
export function uploadController({
  services,
  files,
  config,
}: ControllerDependencies): RequestHandler {
  let receiving = 0;
  return async (req, res) => {
    if (receiving >= config.UPLOAD_CONCURRENCY)
      fail(429, "UPLOAD_BUSY", "Upload capacity reached; try again shortly");
    receiving++;
    const timeout = setTimeout(
      () => req.destroy(new Error("Upload timed out")),
      config.UPLOAD_TIMEOUT_SECONDS * 1000,
    );
    try {
      const result = await services.uploads.execute(
        actor(res),
        req.params.id ? oid(req.params.id) : undefined,
        req.get("idempotency-key"),
        (op) => receiveFile(req, res, op, files),
      );
      res.status(result.status).json(result.body);
    } finally {
      receiving--;
      clearTimeout(timeout);
    }
  };
}
