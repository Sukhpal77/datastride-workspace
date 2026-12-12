import { type ClientSession, type Db, type ObjectId } from "mongodb";
import type { Role } from "../../../../packages/contracts/src/index.js";
import type { User } from "../models/index.js";
export class UserRepository {
  private users;
  private guard;
  constructor(db: Db) {
    this.users = db.collection<User>("users");
    this.guard = db.collection<{ _id: string; revision: number }>(
      "systemGuards",
    );
  }
  byId(id: ObjectId, session?: ClientSession) {
    return this.users.findOne({ _id: id }, { session });
  }
  byEmail(emailNormalized: string) {
    return this.users.findOne({ emailNormalized });
  }
  names(ids: ObjectId[]) {
    return this.users
      .find({ _id: { $in: ids } }, { projection: { name: 1 } })
      .toArray();
  }
  directory() {
    return this.users.find({}, { projection: { name: 1, role: 1 } }).toArray();
  }
  countExisting(ids: ObjectId[]) {
    return this.users.countDocuments({ _id: { $in: ids } });
  }
  countAdmins(session: ClientSession) {
    return this.users.countDocuments({ role: "admin" }, { session });
  }
  lockRoles(session: ClientSession) {
    return this.guard.updateOne(
      { _id: "adminRoles" },
      { $inc: { revision: 1 } },
      { session },
    );
  }
  changeRole(id: ObjectId, role: Role, now: Date, session: ClientSession) {
    return this.users.updateOne(
      { _id: id },
      { $set: { role, updatedAt: now } },
      { session },
    );
  }
  insertSeed(user: User) {
    return this.users.updateOne(
      { emailNormalized: user.emailNormalized },
      { $setOnInsert: user },
      { upsert: true },
    );
  }
}
