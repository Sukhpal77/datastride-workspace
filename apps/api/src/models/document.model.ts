import type { ObjectId } from "mongodb";
import type {
  FileType,
  Permission,
} from "../../../../packages/contracts/src/index.js";
export interface Grant {
  subjectType: "user" | "group";
  subjectId: ObjectId;
  permission: Permission;
}
export interface Doc {
  _id: ObjectId;
  filename: string;
  normalizedFilename: string;
  ownerId: ObjectId;
  type: FileType;
  latestVersionId: ObjectId;
  versionCounter: number;
  currentSize: number;
  grants: Grant[];
  state: "active" | "trashed" | "purging";
  lifecycleRevision: number;
  deletedAt?: Date;
  deletedBy?: ObjectId;
  purgeAfter?: Date;
  createdAt: Date;
  updatedAt: Date;
}
