import type { ObjectId } from "mongodb";
export interface Group {
  sharingRevision?: number;
  _id: ObjectId;
  name: string;
  nameNormalized: string;
  memberIds: ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}
