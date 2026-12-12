import { constants } from "node:fs";
import {
  access,
  mkdir,
  open,
  opendir,
  rename,
  rm,
  stat,
} from "node:fs/promises";
import path from "node:path";
import { fail } from "../errors/app-error.js";
import { inspectFile } from "../validators/file.validator.js";
export class LocalFileStorage {
  readonly root: string;
  constructor(root: string) {
    this.root = path.resolve(root);
  }
  check() {
    return access(this.root, constants.R_OK | constants.W_OK);
  }
  file(key: string) {
    if (!/^[a-f\d]{24}\.(part|bin)$/.test(key))
      fail(500, "STORAGE_KEY", "Invalid storage key");
    const p = path.resolve(this.root, key);
    if (!p.startsWith(this.root + path.sep))
      fail(500, "STORAGE_PATH", "Invalid storage path");
    return p;
  }
  async init() {
    await mkdir(this.root, { recursive: true });
    await access(this.root, constants.R_OK | constants.W_OK);
  }
  async remove(key?: string) {
    if (key) await rm(this.file(key), { force: true });
  }
  async exists(key?: string) {
    if (!key) return false;
    try {
      await stat(this.file(key));
      return true;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return false;
      throw e;
    }
  }

  inspect(key: string, filename: string) {
    return inspectFile(this.file(key), filename);
  }
  async sync(key: string) {
    const handle = await open(this.file(key), "r+");
    try {
      await handle.sync();
    } finally {
      await handle.close();
    }
  }
  async finalize(staging: string, final: string) {
    if (!(await this.exists(final)))
      await rename(this.file(staging), this.file(final));
  }
  async *staleKeys(before: Date) {
    const dir = await opendir(this.root);
    for await (const entry of dir) {
      if (!/^[a-f\d]{24}\.(part|bin)$/.test(entry.name)) continue;
      try {
        const info = await stat(this.file(entry.name));
        if (info.mtimeMs < +before) yield entry.name;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      }
    }
  }
}
