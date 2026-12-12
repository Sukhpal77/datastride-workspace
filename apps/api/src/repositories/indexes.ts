import type { Database } from "../config/database.js";
import type {
  Doc,
  Group,
  Link,
  Operation,
  Session,
  User,
  Version,
} from "../models/index.js";
export async function ensureIndexes(c: Database) {
  await c.db
    .collection<User>("users")
    .createIndex({ emailNormalized: 1 }, { unique: true });
  await c.db
    .collection<Session>("sessions")
    .createIndex({ tokenHash: 1 }, { unique: true });
  await c.db
    .collection<Session>("sessions")
    .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await c.db
    .collection<Group>("groups")
    .createIndex({ nameNormalized: 1 }, { unique: true });
  await c.db.collection<Group>("groups").createIndex({ memberIds: 1 });
  await c.db
    .collection<Doc>("documents")
    .createIndex({ ownerId: 1, state: 1, _id: 1 });
  await c.db
    .collection<Doc>("documents")
    .createIndex({ "grants.subjectType": 1, "grants.subjectId": 1 });
  await c.db
    .collection<Doc>("documents")
    .createIndex({ state: 1, purgeAfter: 1 });
  await c.db
    .collection<Version>("versions")
    .createIndex({ documentId: 1, number: 1 }, { unique: true });
  await c.db
    .collection<Version>("versions")
    .createIndex({ storageKey: 1 }, { unique: true });
  await c.db
    .collection<Link>("shareLinks")
    .createIndex({ tokenHash: 1 }, { unique: true });
  await c.db
    .collection<Link>("shareLinks")
    .createIndex({ documentId: 1, expiresAt: 1 });
  await c.db.collection<Operation>("fileOperations").createIndex(
    { actorId: 1, documentId: 1, kind: 1, idempotencyKey: 1 },
    {
      unique: true,
      partialFilterExpression: { idempotencyKey: { $type: "string" } },
    },
  );
  await c.db
    .collection<Operation>("fileOperations")
    .createIndex({ state: 1, leaseUntil: 1, nextAttemptAt: 1 });
  await c.db.collection<Operation>("fileOperations").createIndex(
    { actorId: 1, kind: 1, idempotencyKey: 1 },
    {
      unique: true,
      partialFilterExpression: {
        kind: "initialUpload",
        idempotencyKey: { $type: "string" },
      },
    },
  );
  await c.db
    .collection<{ _id: string; revision: number }>("systemGuards")
    .updateOne(
      { _id: "adminRoles" },
      { $setOnInsert: { revision: 0 } },
      { upsert: true },
    );
}
