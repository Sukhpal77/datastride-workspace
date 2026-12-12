import { type ClientSession, type Db, type Filter, ObjectId } from "mongodb";
import { DocumentQuery } from "../../../../packages/contracts/src/index.js";
import { RETENTION_MS } from "../constants/lifecycle.js";
import type { Doc, Grant, Operation } from "../models/index.js";
import { visibleFilter } from "../policies/document.policy.js";
import type { Actor } from "../types/actor.js";
export class DocumentRepository {
  private docs;
  constructor(db: Db) {
    this.docs = db.collection<Doc>("documents");
  }
  byId(id: ObjectId, session?: ClientSession) {
    return this.docs.findOne({ _id: id }, { session });
  }
  visible(id: ObjectId, actor: Actor) {
    return this.docs.findOne({ $and: [{ _id: id }, visibleFilter(actor)] });
  }
  async list(actor: Actor, q: DocumentQuery, now: Date) {
    const filters: Filter<Doc>[] = [
      visibleFilter(actor),
      {
        state: {
          $in:
            q.status === "active"
              ? ["active"]
              : q.status === "trash"
                ? ["trashed"]
                : ["active", "trashed"],
        },
      },
      {
        $or: [{ purgeAfter: { $exists: false } }, { purgeAfter: { $gt: now } }],
      },
    ];
    if (q.type) filters.push({ type: q.type });
    if (q.q)
      filters.push({
        normalizedFilename: {
          $regex: q.q.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        },
      });
    const total = await this.docs.countDocuments({ $and: filters });
    if (q.cursor) {
      filters.push({ _id: { $gt: new ObjectId(q.cursor) } });
    }
    const records = await this.docs
      .find({ $and: filters })
      .sort({ _id: 1 })
      .limit(q.limit + 1)
      .toArray();
    const more = records.length > q.limit;
    records.splice(q.limit);
    return {
      records,
      total,
      nextCursor: more ? (records.at(-1)?._id.toHexString() ?? null) : null,
    };
  }
  insert(doc: Doc, session: ClientSession) {
    return this.docs.insertOne(doc, { session });
  }
  activeRevision(op: Operation, session: ClientSession) {
    return this.docs.findOne(
      {
        _id: op.documentId,
        state: "active",
        lifecycleRevision: op.lifecycleRevision,
      },
      { session },
    );
  }
  allocateVersion(op: Operation, now: Date, session: ClientSession) {
    return this.docs.findOneAndUpdate(
      {
        _id: op.documentId,
        state: "active",
        lifecycleRevision: op.lifecycleRevision,
      },
      {
        $inc: { versionCounter: 1 },
        $set: {
          latestVersionId: op.versionId!,
          currentSize: op.size!,
          updatedAt: now,
        },
      },
      { session, returnDocument: "after" },
    );
  }
  trash(doc: Doc, actor: ObjectId, now: Date, session: ClientSession) {
    return this.docs.updateOne(
      {
        _id: doc._id,
        state: "active",
        lifecycleRevision: doc.lifecycleRevision,
      },
      {
        $set: {
          state: "trashed",
          deletedAt: now,
          deletedBy: actor,
          purgeAfter: new Date(+now + RETENTION_MS),
          updatedAt: now,
        },
        $inc: { lifecycleRevision: 1 },
      },
      { session },
    );
  }
  restore(doc: Doc, now: Date) {
    return this.docs.findOneAndUpdate(
      {
        _id: doc._id,
        state: "trashed",
        purgeAfter: { $gt: now },
        lifecycleRevision: doc.lifecycleRevision,
      },
      {
        $set: { state: "active", updatedAt: now },
        $unset: { deletedAt: "", deletedBy: "", purgeAfter: "" },
        $inc: { lifecycleRevision: 1 },
      },
      { returnDocument: "after" },
    );
  }
  touchActive(doc: Doc, now: Date, session: ClientSession) {
    return this.docs.updateOne(
      {
        _id: doc._id,
        state: "active",
        lifecycleRevision: doc.lifecycleRevision,
      },
      { $set: { updatedAt: now } },
      { session },
    );
  }
  replaceGrant(doc: Doc, grant: Grant, now: Date, session: ClientSession) {
    return this.docs.updateOne(
      {
        _id: doc._id,
        state: "active",
        lifecycleRevision: doc.lifecycleRevision,
      },
      [
        {
          $set: {
            grants: {
              $concatArrays: [
                {
                  $filter: {
                    input: "$grants",
                    as: "g",
                    cond: {
                      $not: [
                        {
                          $and: [
                            {
                              $eq: [
                                "$$g.subjectType",
                                { $literal: grant.subjectType },
                              ],
                            },
                            { $eq: ["$$g.subjectId", grant.subjectId] },
                          ],
                        },
                      ],
                    },
                  },
                },
                { $literal: [grant] },
              ],
            },
            updatedAt: { $literal: now },
          },
        },
      ],
      { session },
    );
  }
  removeGrant(
    doc: Doc,
    subject: Pick<Grant, "subjectType" | "subjectId">,
    now: Date,
  ) {
    return this.docs.updateOne(
      {
        _id: doc._id,
        state: "active",
        lifecycleRevision: doc.lifecycleRevision,
      },
      { $pull: { grants: subject }, $set: { updatedAt: now } },
    );
  }
  removeGroupGrants(id: ObjectId, session: ClientSession) {
    return this.docs.updateMany(
      { "grants.subjectId": id },
      { $pull: { grants: { subjectType: "group", subjectId: id } } },
      { session },
    );
  }
  expired(now: Date) {
    return this.docs
      .find(
        { state: "trashed", purgeAfter: { $lte: now } },
        { projection: { _id: 1 } },
      )
      .batchSize(50);
  }
  purgeCandidate(
    id: ObjectId,
    now: Date,
    automatic: boolean,
    session: ClientSession,
  ) {
    return this.docs.findOne(
      {
        _id: id,
        state: "trashed",
        ...(automatic ? { purgeAfter: { $lte: now } } : {}),
      },
      { session },
    );
  }
  markPurging(id: ObjectId, now: Date, session: ClientSession) {
    return this.docs.updateOne(
      { _id: id, state: "trashed" },
      {
        $set: { state: "purging", updatedAt: now },
        $inc: { lifecycleRevision: 1 },
      },
      { session },
    );
  }
  deletePurging(id: ObjectId, session: ClientSession) {
    return this.docs.deleteOne({ _id: id, state: "purging" }, { session });
  }
}
