import { mkdtemp, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { beforeEach, afterEach, it, expect } from "vitest";
import { inspectFile } from "../../../apps/api/src/validators/file.validator.js";
let root: string;
beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), "datastride-file-unit-"));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});
it("normalizes a display basename without using it as a storage path", async () => {
  const file = path.join(root, "random-key");
  await writeFile(file, "hello");
  expect((await inspectFile(file, "../../notes.txt")).filename).toBe(
    "notes.txt",
  );
});
it.each(["bad\rname.txt", "bad\nname.txt", "bad\u0000name.txt"])(
  "rejects control characters in filenames",
  async (filename) => {
    const file = path.join(root, "random-key");
    await writeFile(file, "hello");
    await expect(inspectFile(file, filename)).rejects.toMatchObject({
      code: "FILENAME",
    });
  },
);
