import type { ObjectId } from "mongodb";
export interface Link {
  _id: ObjectId;
  documentId: ObjectId;
  tokenHash: string;
  createdBy: ObjectId;
  createdAt: Date;
  expiresAt: Date;
  revokedAt?: Date;
}
