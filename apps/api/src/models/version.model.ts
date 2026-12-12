import type { ObjectId } from "mongodb";
import type { FileType } from "../../../../packages/contracts/src/index.js";
export interface Version {
  _id: ObjectId;
  documentId: ObjectId;
  number: number;
  storageKey: string;
  originalFilename: string;
  type: FileType;
  size: number;
  sha256: string;
  uploadedBy: ObjectId;
  createdAt: Date;
}
