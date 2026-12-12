import type { Response } from "express";
import { createReadStream } from "node:fs";
import { fail } from "../errors/app-error.js";
import type { LocalFileStorage } from "../storage/local-file-storage.js";
export async function sendFile(
  res: Response,
  files: LocalFileStorage,
  content: { key: string; filename: string; type: string },
  inline = false,
) {
  if (!(await files.exists(content.key)))
    fail(503, "FILE_UNAVAILABLE", "File temporarily unavailable");
  res.type(
    content.type === "pdf"
      ? "application/pdf"
      : content.type === "csv"
        ? "text/csv"
        : "text/plain",
  );
  res.setHeader(
    "Content-Disposition",
    `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(content.filename).replace(/'/g, "%27")}`,
  );
  await new Promise<void>((resolve, reject) => {
    const stream = createReadStream(files.file(content.key));
    stream.on("error", reject);
    res.on("close", () => {
      stream.destroy();
      resolve();
    });
    res.on("finish", resolve);
    stream.pipe(res);
  });
}
