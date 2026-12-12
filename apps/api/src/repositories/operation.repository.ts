import type { ClientSession, Db, ObjectId } from "mongodb";
import { DAY_MS, LEASE_MS } from "../constants/lifecycle.js";
import type { Operation } from "../models/index.js";
import { token } from "../utilities/crypto.js";
export const ownership = (op: Operation) => ({
  _id: op._id,
  fence: op.fence,
  leaseOwner: op.leaseOwner,
});
export class OperationRepository {
  private operations;
  constructor(db: Db) {
    this.operations = db.collection<Operation>("fileOperations");
  }
  byId(id: ObjectId) {
    return this.operations.findOne({ _id: id });
  }
  forActor(id: ObjectId, actorId?: ObjectId) {
    return this.operations.findOne({
      _id: id,
      ...(actorId ? { actorId } : {}),
    });
  }
  idempotent(
    actorId: ObjectId,
    kind: Operation["kind"],
    key: string,
    documentId?: ObjectId,
  ) {
    return this.operations.findOne({
      actorId,
      kind,
      idempotencyKey: key,
      ...(documentId ? { documentId } : {}),
    });
  }
  owned(op: Operation, state?: Operation["state"], session?: ClientSession) {
    return this.operations.findOne(
      { ...ownership(op), ...(state ? { state } : {}) },
      { session },
    );
  }
  insert(op: Operation, session?: ClientSession) {
    return this.operations.insertOne(op, { session });
  }
  transition(
    op: Operation,
    from: Operation["state"][],
    patch: Partial<Operation>,
    session?: ClientSession,
  ) {
    return this.operations.updateOne(
      { ...ownership(op), state: { $in: from } },
      { $set: patch },
      { session },
    );
  }
  patchOwned(
    op: Operation,
    patch: Partial<Operation>,
    session?: ClientSession,
  ) {
    return this.operations.updateOne(
      ownership(op),
      { $set: patch },
      { session },
    );
  }
  heartbeat(op: Operation, now: Date) {
    return this.operations.updateOne(
      {
        ...ownership(op),
        state: {
          $in: [
            "receiving",
            "staged",
            "finalized",
            "pending",
            "deleting",
            "aborting",
          ],
        },
      },
      { $set: { leaseUntil: new Date(+now + LEASE_MS) } },
    );
  }
  claimNext(now: Date) {
    return this.operations.findOneAndUpdate(
      {
        state: {
          $in: [
            "receiving",
            "staged",
            "finalized",
            "aborting",
            "pending",
            "deleting",
          ],
        },
        leaseUntil: { $lte: now },
        $or: [
          { nextAttemptAt: { $exists: false } },
          { nextAttemptAt: { $lte: now } },
        ],
      },
      {
        $set: {
          leaseOwner: token(),
          leaseUntil: new Date(+now + LEASE_MS),
          updatedAt: now,
        },
        $inc: { fence: 1, attempts: 1 },
      },
      { returnDocument: "after" },
    );
  }
  pendingUploads(documentId: ObjectId) {
    return this.operations
      .find({
        documentId,
        kind: { $ne: "purge" },
        state: { $nin: ["committed", "cleaned"] },
      })
      .batchSize(50);
  }
  claimUpload(op: Operation, owner: string, now: Date) {
    return this.operations.findOneAndUpdate(
      { _id: op._id, fence: op.fence, leaseUntil: { $lte: now } },
      {
        $set: { leaseOwner: owner, leaseUntil: new Date(+now + LEASE_MS) },
        $inc: { fence: 1 },
      },
      { returnDocument: "after" },
    );
  }
  expireCompleted(now: Date) {
    return this.operations.deleteMany({
      state: { $in: ["committed", "cleaned", "completed"] },
      updatedAt: { $lt: new Date(+now - DAY_MS) },
    });
  }
  references(key: string) {
    return this.operations.findOne({
      $or: [{ stagingKey: key }, { finalKey: key }],
      state: { $nin: ["cleaned", "completed"] },
    });
  }
}
