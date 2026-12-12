import type { Request, Response } from "express";
import multer from "multer";
import { MAX_FILE } from "../constants/lifecycle.js";
import { fail } from "../errors/app-error.js";
import type { Operation } from "../models/index.js";
import type { LocalFileStorage } from "../storage/local-file-storage.js";
export async function receiveFile(
  req: Request,
  res: Response,
  op: Operation,
  files: LocalFileStorage,
) {
  const upload = multer({
    storage: multer.diskStorage({
      destination: files.root,
      filename: (_req, _file, callback) => callback(null, op.stagingKey!),
    }),
    limits: { fileSize: MAX_FILE + 1, files: 1, fields: 0, parts: 2 },
  }).single("file");
  await new Promise<void>((resolve, reject) =>
    upload(req, res, (error) => (error ? reject(error) : resolve())),
  );
  if (!req.file) return fail(400, "FILE_REQUIRED", "Choose a file");
  return files.inspect(op.stagingKey!, req.file.originalname);
}
