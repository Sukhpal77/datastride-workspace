import { randomUUID } from "node:crypto";
import { MongoClient, ObjectId } from "mongodb";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, expect } from "vitest";
import { createApp } from "../../apps/api/src/app.js";
import { config } from "../../apps/api/src/config/environment.js";
import type { Role } from "../../packages/contracts/src/index.js";
import { seed } from "../../scripts/seed.js";
import { Context } from "../support/database.js";
process.env.MONGOMS_DOWNLOAD_DIR = path.resolve(".cache/mongodb");
let repl: MongoMemoryReplSet,
  client: MongoClient,
  c: Context,
  root: string,
  api: ReturnType<typeof createApp>;
import {
  protectedRequest,
  authenticatedGet,
  type Login,
} from "../helpers/http-client.js";
let alice: Login, bob: Login, charlie: Login, david: Login;
const origin = "http://localhost:3000";
const mut = (
  who: Login,
  method: "post" | "put" | "patch" | "delete",
  url: string,
) => protectedRequest(api.app, who, method, url);
const get = (who: Login, url: string) => authenticatedGet(api.app, who, url);
async function login(name: string): Promise<Login> {
  const r = await request(api.app)
    .post("/api/auth/login")
    .set("Origin", origin)
    .send({ email: `${name}@datastride.local`, password: "DemoPass123!" });
  expect(r.status).toBe(200);
  return {
    cookie: r.headers["set-cookie"][0].split(";")[0],
    csrf: r.body.csrfToken,
    id: r.body.user.id,
  };
}
async function upload(who = bob, text = "original", filename = "example.txt") {
  const r = await mut(who, "post", "/documents").attach(
    "file",
    Buffer.from(text),
    filename,
  );
  expect(r.status, r.text).toBe(201);
  return r.body.documentId as string;
}
async function grant(id: string, subject: Login, permission = "view") {
  return mut(alice, "put", `/documents/${id}/grants/user/${subject.id}`).send({
    permission,
  });
}
async function asActor(who: Login) {
  return c.actor(new ObjectId(who.id));
}
export function setupApiSuite() {
  beforeAll(async () => {
    if (!process.env.TEST_MONGODB_URI)
      repl = await MongoMemoryReplSet.create({
        replSet: { count: 1 },
        binary: { version: "8.0.17" },
      });
    client = await new MongoClient(
      process.env.TEST_MONGODB_URI ?? repl.getUri(),
    ).connect();
    root = await mkdtemp(path.join(os.tmpdir(), "datastride-tests-"));
    clock.reset();
    c = new Context(
      client,
      client.db("datastride_test_" + randomUUID().replaceAll("-", "")),
      { ...config(), STORAGE_ROOT: root },
      () => clock.now,
    );
    api = createApp(c);
    await api.files.init();
    await seed(c, "DemoPass123!");
  }, 900000);
  beforeEach(async () => {
    api = createApp(c); // Isolate rate-limit stores between test scenarios.
    for (const name of [
      "documents",
      "versions",
      "groups",
      "sessions",
      "shareLinks",
      "fileOperations",
      "workerHealth",
    ])
      await c.db.collection(name).deleteMany({});
    for (const [name, role] of [
      ["alice", "admin"],
      ["bob", "editor"],
      ["charlie", "editor"],
      ["david", "viewer"],
    ] as [string, Role][])
      await c
        .users()
        .updateOne(
          { emailNormalized: `${name}@datastride.local` },
          { $set: { role } },
        );
    clock.reset();
    alice = await login("alice");
    bob = await login("bob");
    charlie = await login("charlie");
    david = await login("david");
  });
  afterAll(async () => {
    if (c) await c.db.dropDatabase();
    await client?.close();
    await repl?.stop();
    if (root) await rm(root, { recursive: true, force: true });
  });
}
export {
  origin,
  login,
  alice,
  api,
  asActor,
  bob,
  c,
  charlie,
  david,
  get,
  grant,
  mut,
  upload,
};
export const clock = {
  now: new Date("2026-12-12T00:00:00Z"),
  reset() {
    this.now = new Date("2026-12-12T00:00:00Z");
  },
  advance(ms: number) {
    this.now = new Date(+this.now + ms);
  },
};
