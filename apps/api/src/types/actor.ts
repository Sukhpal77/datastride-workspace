import type { ObjectId } from "mongodb";
import type { Role } from "../../../../packages/contracts/src/index.js";
export interface Actor {
  userId: ObjectId;
  role: Role;
  groupIds: ObjectId[];
}
