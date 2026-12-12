import type { ObjectId } from "mongodb";
import type { FileType } from "../../../../packages/contracts/src/index.js";
export interface Operation {
  _id: ObjectId;
  kind: "initialUpload" | "versionUpload" | "purge";
  documentId: ObjectId;
  versionId?: ObjectId;
  actorId: ObjectId;
  idempotencyKey?: string;
  payloadFingerprint?: string;
  filename?: string;
  type?: FileType;
  size?: number;
  sha256?: string;
  lifecycleRevision?: number;
  stagingKey?: string;
  finalKey?: string;
  state:
    | "receiving"
    | "staged"
    | "finalized"
    | "committed"
    | "aborting"
    | "cleaned"
    | "pending"
    | "deleting"
    | "completed";
  leaseOwner: string;
  leaseUntil: Date;
  fence: number;
  attempts: number;
  nextAttemptAt?: Date;
  lastErrorCode?: string;
  createdAt: Date;
  updatedAt: Date;
}
