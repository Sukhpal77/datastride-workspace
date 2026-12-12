import type { ClientSession, Db, ObjectId } from "mongodb";
import type { VersionQuery } from "../../../../packages/contracts/src/index.js";
import type { Version } from "../models/index.js";
export class VersionRepository {
  private versions;
  constructor(db: Db) {
    this.versions = db.collection<Version>("versions");
  }
  byId(id: ObjectId, documentId?: ObjectId) {
    return this.versions.findOne({
      _id: id,
      ...(documentId ? { documentId } : {}),
    });
  }
  byKey(storageKey: string) {
    return this.versions.findOne({ storageKey });
  }
  list(documentId: ObjectId, q: VersionQuery) {
    return this.versions
      .find({ documentId, ...(q.before ? { number: { $lt: q.before } } : {}) })
      .sort({ number: -1 })
      .limit(q.limit + 1)
      .toArray();
  }
  forDocument(documentId: ObjectId) {
    return this.versions.find({ documentId }).batchSize(50);
  }
  insert(version: Version, session: ClientSession) {
    return this.versions.insertOne(version, { session });
  }
  deleteForDocument(documentId: ObjectId, session: ClientSession) {
    return this.versions.deleteMany({ documentId }, { session });
  }
}
