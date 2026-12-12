import type { ClientSession, Db, ObjectId } from "mongodb";
import type { Group } from "../models/index.js";
export class GroupRepository {
  private groups;
  constructor(db: Db) {
    this.groups = db.collection<Group>("groups");
  }
  memberships(userId: ObjectId) {
    return this.groups
      .find({ memberIds: userId }, { projection: { _id: 1 } })
      .toArray();
  }
  byId(id: ObjectId, session?: ClientSession) {
    return this.groups.findOne({ _id: id }, { session });
  }
  directory(admin: boolean) {
    return this.groups
      .find({}, { projection: admin ? { sharingRevision: 0 } : { name: 1 } })
      .toArray();
  }
  insert(group: Group) {
    return this.groups.insertOne(group);
  }
  rename(id: ObjectId, name: string, now: Date) {
    return this.groups.findOneAndUpdate(
      { _id: id },
      { $set: { name, nameNormalized: name.toLowerCase(), updatedAt: now } },
      { returnDocument: "after", projection: { sharingRevision: 0 } },
    );
  }
  delete(id: ObjectId, session: ClientSession) {
    return this.groups.deleteOne({ _id: id }, { session });
  }
  setMember(id: ObjectId, userId: ObjectId, include: boolean, now: Date) {
    return this.groups.updateOne(
      { _id: id },
      include
        ? { $addToSet: { memberIds: userId }, $set: { updatedAt: now } }
        : { $pull: { memberIds: userId }, $set: { updatedAt: now } },
    );
  }
  lockExisting(id: ObjectId, session: ClientSession) {
    return this.groups.updateOne(
      { _id: id },
      { $inc: { sharingRevision: 1 } },
      { session },
    );
  }
}
