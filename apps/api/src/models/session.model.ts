import type { ObjectId } from "mongodb";
export interface Session {
  _id: ObjectId;
  tokenHash: string;
  userId: ObjectId;
  csrfToken: string;
  expiresAt: Date;
  createdAt: Date;
}
