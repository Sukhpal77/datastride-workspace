import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  FILE_TYPES,
  type FileType,
} from "../../../../packages/contracts/src/index.js";
import { MAX_FILE } from "../constants/lifecycle.js";
import { fail } from "../errors/app-error.js";
import { hash } from "../utilities/crypto.js";
export async function inspectFile(file: string, original: string) {
  const filename = original.split(/[\\/]/).pop()!.normalize("NFC");
  if (
    !filename ||
    filename.length > 255 ||
    Array.from(filename).some(
      (character) =>
        character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127,
    )
  )
    fail(400, "FILENAME", "Invalid filename");
  const type = path.extname(filename).slice(1).toLowerCase() as FileType;
  if (!FILE_TYPES.includes(type))
    fail(415, "FILE_TYPE", "Only PDF, CSV and TXT files are supported");
  const bytes = await readFile(file);
  if (!bytes.length) fail(400, "EMPTY_FILE", "The file must not be empty");
  if (bytes.length > MAX_FILE)
    fail(413, "FILE_SIZE", "Maximum file size is 5 MiB");
  if (type === "pdf") {
    if (bytes.subarray(0, 5).toString() !== "%PDF-")
      fail(415, "FILE_CONTENT", "The file is not a PDF");
  } else {
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      fail(415, "FILE_CONTENT", "Text and CSV must be valid UTF-8");
    }
    if (bytes.includes(0))
      fail(415, "FILE_CONTENT", "Binary content is not allowed");
  }
  return { filename, type, size: bytes.length, sha256: hash(bytes) };
}
