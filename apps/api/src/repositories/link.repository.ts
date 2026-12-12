import type { ClientSession, Db, ObjectId } from "mongodb";
import type { Link } from "../models/index.js";
export class LinkRepository {
  private links;
  constructor(db: Db) {
    this.links = db.collection<Link>("shareLinks");
  }
  byHash(tokenHash: string) {
    return this.links.findOne({ tokenHash });
  }
  active(documentId: ObjectId, now: Date) {
    return this.links
      .find(
        { documentId, expiresAt: { $gt: now }, revokedAt: { $exists: false } },
        { projection: { tokenHash: 0 } },
      )
      .toArray();
  }
  insert(link: Link, session: ClientSession) {
    return this.links.insertOne(link, { session });
  }
  revoke(id: ObjectId, documentId: ObjectId, now: Date) {
    return this.links.updateOne(
      { _id: id, documentId },
      { $set: { revokedAt: now } },
    );
  }
  revokeAll(documentId: ObjectId, now: Date, session: ClientSession) {
    return this.links.updateMany(
      { documentId, revokedAt: { $exists: false } },
      { $set: { revokedAt: now } },
      { session },
    );
  }
  deleteForDocument(documentId: ObjectId, session: ClientSession) {
    return this.links.deleteMany({ documentId }, { session });
  }
}
