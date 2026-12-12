import { rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, URL } from "node:url";
const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const target = path.resolve(root, "dist");
if (path.dirname(target) !== root || path.basename(target) !== "dist")
  throw new Error("Refusing to clean outside the generated build directory");
await rm(target, { recursive: true, force: true });
