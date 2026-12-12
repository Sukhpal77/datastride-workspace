import { randomUUID } from "node:crypto";
// Test-only harness: never imported or copied into the runtime image.
import express from "express";
import { MongoClient } from "mongodb";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { mkdtemp, rm, opendir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createApp } from "../../apps/api/src/app.js";
import { Database as Context } from "../../apps/api/src/config/database.js";
import { config } from "../../apps/api/src/config/environment.js";
import { seed } from "../../scripts/seed.js";
process.env.MONGOMS_DOWNLOAD_DIR = path.resolve(".cache/mongodb");
const repl = process.env.TEST_MONGODB_URI
  ? undefined
  : await MongoMemoryReplSet.create({
      replSet: { count: 1 },
      binary: { version: "8.0.17" },
    });
const client = await new MongoClient(
  process.env.TEST_MONGODB_URI ?? repl!.getUri(),
).connect();
const root = await mkdtemp(path.join(os.tmpdir(), "datastride-e2e-"));
let offset = 0;
const c = new Context(
  client,
  client.db("datastride_e2e_" + randomUUID().replaceAll("-", "")),
  {
    ...config(),
    APP_ORIGIN: "http://localhost:3100",
    PORT: 3100,
    STORAGE_ROOT: root,
  },
  () => new Date(Date.now() + offset),
);
await seed(c, "DemoPass123!");
const { app, files, services } = createApp(c);
await files.init();
await services.recovery.tick();
const harness = express();
harness.post("/__test/advance", express.json(), (req, res) => {
  offset += Number(req.body.ms) || 0;
  res.sendStatus(204);
});
harness.post("/__test/reset", async (_req, res) => {
  offset = 0;
  for (const name of [
    "documents",
    "versions",
    "groups",
    "sessions",
    "shareLinks",
    "fileOperations",
    "workerHealth",
    "users",
  ])
    await c.db.collection(name).deleteMany({});
  for await (const entry of await opendir(root))
    await rm(path.join(root, entry.name), { force: true });
  await seed(c, "DemoPass123!");
  await services.recovery.tick();
  res.sendStatus(204);
});
harness.use(app);
const server = harness.listen(3100, "127.0.0.1");
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, () => {
    server.close(() => {
      void (async () => {
        await c.db.dropDatabase();
        await client.close();
        await repl?.stop();
        await rm(root, { recursive: true, force: true });
        process.exit(0);
      })();
    });
  });
