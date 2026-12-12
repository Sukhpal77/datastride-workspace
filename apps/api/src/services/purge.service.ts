import { ObjectId } from "mongodb";
import type { Database } from "../config/database.js";
import { fail } from "../errors/app-error.js";
import type { Operation } from "../models/index.js";
import type { Repositories } from "../repositories/index.js";
import type { LocalFileStorage } from "../storage/local-file-storage.js";
import type { Actor } from "../types/actor.js";
import type { DocumentService } from "./document.service.js";
import type { UploadService } from "./upload.service.js";
export class PurgeService {
  constructor(
    private db: Database,
    private repositories: Repositories,
    private files: LocalFileStorage,
    private documents: DocumentService,
    private uploads: UploadService,
  ) {}
  async start(id: ObjectId, actor?: Actor) {
    if (actor) await this.documents.require(actor, id, "purge");
    return this.db.transaction(async (session) => {
      const doc = await this.repositories.documents.purgeCandidate(
        id,
        this.db.now(),
        !actor,
        session,
      );
      if (!doc) return;
      await this.repositories.documents.markPurging(id, this.db.now(), session);
      const op: Operation = {
        _id: new ObjectId(),
        kind: "purge",
        documentId: id,
        actorId: actor?.userId ?? doc.ownerId,
        state: "pending",
        leaseOwner: "",
        leaseUntil: new Date(0),
        fence: 0,
        attempts: 0,
        createdAt: this.db.now(),
        updatedAt: this.db.now(),
      };
      await this.repositories.operations.insert(op, session);
      return op._id;
    });
  }
  async finish(op: Operation) {
    if (
      !(
        await this.repositories.operations.transition(
          op,
          ["pending", "deleting"],
          { state: "deleting" },
        )
      ).matchedCount
    )
      fail(409, "PURGE_LEASE", "Purge lease lost");
    for await (const upload of this.repositories.operations.pendingUploads(
      op.documentId,
    )) {
      if (upload.leaseUntil > this.db.now())
        throw new Error("Waiting for active upload");
      const claimed = await this.repositories.operations.claimUpload(
        upload,
        op.leaseOwner,
        this.db.now(),
      );
      if (!claimed) throw new Error("Upload lease changed");
      await this.uploads.abort(claimed);
    }
    for await (const version of this.repositories.versions.forDocument(
      op.documentId,
    ))
      await this.files.remove(version.storageKey);
    await this.db.transaction(async (session) => {
      if (!(await this.repositories.operations.owned(op, undefined, session)))
        fail(409, "PURGE_LEASE", "Purge lease lost");
      await this.repositories.versions.deleteForDocument(
        op.documentId,
        session,
      );
      await this.repositories.links.deleteForDocument(op.documentId, session);
      await this.repositories.documents.deletePurging(op.documentId, session);
      await this.repositories.operations.patchOwned(
        op,
        { state: "completed", updatedAt: this.db.now() },
        session,
      );
    });
  }
}
