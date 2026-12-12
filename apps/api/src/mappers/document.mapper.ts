import type { ObjectId } from "mongodb";
import type { DocumentSummary } from "../../../../packages/contracts/src/index.js";
import type { Doc } from "../models/index.js";
import { capabilities } from "../policies/document.policy.js";
import type { Actor } from "../types/actor.js";
import { same } from "../utilities/ids.js";
export function documentMapper(
  actor: Actor,
  doc: Doc,
  names: Map<string, string>,
  now: Date,
  detail = false,
): DocumentSummary {
  const summary = (id: ObjectId) => ({
    id: id.toHexString(),
    name: names.get(id.toHexString()) ?? "Unknown user",
  });
  const common = {
    id: doc._id.toHexString(),
    filename: doc.filename,
    state: doc.state as "active" | "trashed",
    deletedAt: doc.deletedAt?.toISOString(),
    deletedBy: doc.deletedBy ? summary(doc.deletedBy) : undefined,
  };
  if (
    doc.state === "trashed" &&
    actor.role !== "admin" &&
    !same(actor.userId, doc.ownerId)
  )
    return common;
  return {
    ...common,
    owner: summary(doc.ownerId),
    type: doc.type,
    size: doc.currentSize,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
    capabilities: capabilities(
      actor,
      doc,
      now,
    ) as DocumentSummary["capabilities"],
    ...(detail ? { purgeAfter: doc.purgeAfter?.toISOString() } : {}),
  };
}
