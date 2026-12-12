import type { ObjectId } from "mongodb";
import type {
  DocumentQuery,
  VersionQuery,
} from "../../../../packages/contracts/src/index.js";
import type { Database } from "../config/database.js";
import { fail } from "../errors/app-error.js";
import { documentMapper } from "../mappers/document.mapper.js";
import type { Doc } from "../models/index.js";
import type { Action } from "../policies/document.policy.js";
import { requireAction } from "../policies/document.policy.js";
import type { Repositories } from "../repositories/index.js";
import type { Actor } from "../types/actor.js";
export class DocumentService {
  constructor(
    private db: Database,
    private repositories: Repositories,
  ) {}
  async require(actor: Actor, id: ObjectId, action: Action) {
    const doc = await this.repositories.documents.visible(id, actor);
    if (!doc) return fail(404, "NOT_FOUND", "Document not found");
    requireAction(actor, doc, action, this.db.now());
    return doc;
  }
  async names(ids: ObjectId[]) {
    return new Map(
      (await this.repositories.users.names(ids)).map((user) => [
        user._id.toHexString(),
        user.name,
      ]),
    );
  }
  async details(actor: Actor, id: ObjectId) {
    const doc = await this.require(actor, id, "readMetadata");
    return this.mapDetail(actor, doc);
  }
  private async mapDetail(actor: Actor, doc: Doc) {
    return documentMapper(
      actor,
      doc,
      await this.names([
        doc.ownerId,
        ...(doc.deletedBy ? [doc.deletedBy] : []),
      ]),
      this.db.now(),
      true,
    );
  }
  async list(actor: Actor, query: DocumentQuery) {
    const { records, total, nextCursor } =
      await this.repositories.documents.list(actor, query, this.db.now());
    const names = await this.names(
      records.flatMap((d) => [
        d.ownerId,
        ...(d.deletedBy ? [d.deletedBy] : []),
      ]),
    );
    return {
      items: records.map((doc) =>
        documentMapper(actor, doc, names, this.db.now()),
      ),
      total,
      nextCursor,
    };
  }
  async content(actor: Actor, id: ObjectId, versionId?: ObjectId) {
    const doc = await this.require(actor, id, "readContent");
    const version = await this.repositories.versions.byId(
      versionId ?? doc.latestVersionId,
      doc._id,
    );
    if (!version)
      return fail(
        versionId ? 404 : 503,
        versionId ? "NOT_FOUND" : "FILE_UNAVAILABLE",
        versionId ? "Version not found" : "File temporarily unavailable",
      );
    return {
      key: version.storageKey,
      filename: versionId ? version.originalFilename : doc.filename,
      type: version.type,
    };
  }
  async versions(actor: Actor, id: ObjectId, query: VersionQuery) {
    const doc = await this.require(actor, id, "readHistory");
    const records = await this.repositories.versions.list(doc._id, query);
    const more = records.length > query.limit;
    records.splice(query.limit);
    const names = await this.names(records.map((v) => v.uploadedBy));
    return {
      items: records.map((v) => ({
        id: v._id.toHexString(),
        number: v.number,
        size: v.size,
        createdAt: v.createdAt.toISOString(),
        uploadedBy: {
          id: v.uploadedBy.toHexString(),
          name: names.get(v.uploadedBy.toHexString()) ?? "Unknown user",
        },
      })),
      nextBefore: more ? (records.at(-1)?.number ?? null) : null,
    };
  }
  async trash(actor: Actor, id: ObjectId) {
    const doc = await this.require(actor, id, "trash");
    await this.db.transaction(async (session) => {
      if (
        !(
          await this.repositories.documents.trash(
            doc,
            actor.userId,
            this.db.now(),
            session,
          )
        ).matchedCount
      )
        fail(409, "DOCUMENT_CHANGED", "Document changed");
      await this.repositories.links.revokeAll(id, this.db.now(), session);
    });
    return this.details(actor, id);
  }
  async restore(actor: Actor, id: ObjectId) {
    const doc = await this.require(actor, id, "restore");
    const result = await this.repositories.documents.restore(
      doc,
      this.db.now(),
    );
    if (!result)
      return fail(409, "DOCUMENT_CHANGED", "Document cannot be restored");
    return this.mapDetail(actor, result);
  }
  async operation(actor: Actor, id: ObjectId) {
    const op = await this.repositories.operations.forActor(
      id,
      actor.role === "admin" ? undefined : actor.userId,
    );
    if (!op) return fail(404, "NOT_FOUND", "Operation not found");
    const parent = await this.repositories.documents.byId(op.documentId);
    if (parent && parent.state !== "purging")
      requireAction(actor, parent, "readMetadata", this.db.now());
    return {
      id: op._id.toHexString(),
      state: op.state,
      documentId: op.documentId.toHexString(),
      versionId: op.versionId?.toHexString(),
    };
  }
}
