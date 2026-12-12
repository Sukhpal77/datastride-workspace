import type { ObjectId } from "mongodb";
import type { Role } from "../../../../packages/contracts/src/index.js";
export interface User {
  _id: ObjectId;
  name: string;
  emailNormalized: string;
  passwordHash: string;
  role: Role;
  createdAt: Date;
  updatedAt: Date;
}
