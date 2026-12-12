import type { Db, ObjectId } from "mongodb";
import type { Session } from "../models/index.js";
export class SessionRepository {
  private sessions;
  constructor(db: Db) {
    this.sessions = db.collection<Session>("sessions");
  }
  valid(tokenHash: string, now: Date) {
    return this.sessions.findOne({ tokenHash, expiresAt: { $gt: now } });
  }
  insert(record: Session) {
    return this.sessions.insertOne(record);
  }
  deleteByToken(tokenHash: string) {
    return this.sessions.deleteOne({ tokenHash });
  }
  delete(id: ObjectId) {
    return this.sessions.deleteOne({ _id: id });
  }
}
