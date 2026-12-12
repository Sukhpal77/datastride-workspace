import { ObjectId } from "mongodb";
import type { Database } from "../config/database.js";
import { HEARTBEAT_MS, LEASE_MS } from "../constants/lifecycle.js";
import { fail } from "../errors/app-error.js";
import type { Operation } from "../models/index.js";
import { requireAction } from "../policies/document.policy.js";
import type { Repositories } from "../repositories/index.js";
import type { LocalFileStorage } from "../storage/local-file-storage.js";
import type { Actor } from "../types/actor.js";
import { hash, token } from "../utilities/crypto.js";
import { logger } from "../utilities/logger.js";
import type { ActorService } from "./actor.service.js";
import type { DocumentService } from "./document.service.js";
export type FileInspection = Awaited<ReturnType<LocalFileStorage["inspect"]>>;
export class UploadService {
  constructor(
    private db: Database,
    private repositories: Repositories,
    private files: LocalFileStorage,
    private actors: ActorService,
    private documents: DocumentService,
  ) {}
  async execute(
    actor: Actor,
    id: ObjectId | undefined,
    key: string | undefined,
    receive: (operation: Operation) => Promise<FileInspection>,
  ) {
    const { op, existing } = await this.begin(actor, id, key);
    if (existing) {
      const temporary = { ...op, stagingKey: `${new ObjectId()}.part` };
      try {
        return await this.repeatResult(op, await receive(temporary));
      } finally {
        await this.files.remove(temporary.stagingKey);
      }
    }
    const heartbeat = setInterval(() => {
      void this.heartbeat(op).catch((error) =>
        logger.error("upload_heartbeat_failed", {
          operationId: op._id.toHexString(),
          errorType: error instanceof Error ? error.name : "unknown",
        }),
      );
    }, HEARTBEAT_MS);
    try {
      const info = await receive(op);
      await this.stage(op, info);
      await this.finalize(op);
      const version = await this.publish(op);
      return {
        status: 201,
        body: {
          documentId: op.documentId,
          versionId: version._id,
          number: version.number,
        },
      };
    } catch (error) {
      try {
        await this.abort(op);
      } catch (cleanupError) {
        logger.error("upload_cleanup_deferred", {
          operationId: op._id.toHexString(),
          errorType:
            cleanupError instanceof Error ? cleanupError.name : "unknown",
        });
      }
      throw error;
    } finally {
      clearInterval(heartbeat);
    }
  }
  async begin(actor: Actor, documentId?: ObjectId, key?: string) {
    if (key && !/^[\w-]{8,100}$/.test(key))
      fail(
        400,
        "IDEMPOTENCY_KEY",
        "Idempotency key must be 8–100 letters, digits, underscores or hyphens",
      );
    const target = documentId
      ? await this.documents.require(actor, documentId, "addVersion")
      : undefined;
    if (!target && actor.role === "viewer")
      fail(403, "FORBIDDEN", "Viewers cannot upload");
    const kind = target ? "versionUpload" : "initialUpload";
    if (key) {
      const prior = await this.repositories.operations.idempotent(
        actor.userId,
        kind,
        key,
        target?._id,
      );
      if (prior) return { op: prior, existing: true };
    }
    const versionId = new ObjectId();
    const op: Operation = {
      _id: new ObjectId(),
      kind,
      documentId: target ? target._id : new ObjectId(),
      versionId,
      actorId: actor.userId,
      ...(key ? { idempotencyKey: key } : {}),
      lifecycleRevision: target?.lifecycleRevision ?? 0,
      stagingKey: `${versionId}.part`,
      finalKey: `${versionId}.bin`,
      state: "receiving",
      leaseOwner: token(),
      leaseUntil: new Date(+this.db.now() + LEASE_MS),
      fence: 1,
      attempts: 0,
      createdAt: this.db.now(),
      updatedAt: this.db.now(),
    };
    try {
      await this.repositories.operations.insert(op);
    } catch (error) {
      if (key && (error as { code?: number }).code === 11000) {
        const prior = await this.repositories.operations.idempotent(
          actor.userId,
          kind,
          key,
          target?._id,
        );
        if (prior) return { op: prior, existing: true };
      }
      throw error;
    }
    return { op, existing: false };
  }
  heartbeat(op: Operation) {
    return this.repositories.operations.heartbeat(op, this.db.now());
  }
  async stage(op: Operation, info: FileInspection) {
    await this.files.sync(op.stagingKey!);
    const patch = {
      ...info,
      payloadFingerprint: hash(JSON.stringify(info)),
      state: "staged" as const,
      updatedAt: this.db.now(),
    };
    if (
      !(await this.repositories.operations.transition(op, ["receiving"], patch))
        .matchedCount
    )
      fail(409, "UPLOAD_LEASE", "Upload ownership changed");
    Object.assign(op, patch);
  }
  async finalize(op: Operation) {
    await this.files.finalize(op.stagingKey!, op.finalKey!);
    if (
      !(
        await this.repositories.operations.transition(
          op,
          ["staged", "finalized"],
          { state: "finalized", updatedAt: this.db.now() },
        )
      ).matchedCount
    )
      fail(409, "UPLOAD_LEASE", "Upload ownership changed");
    op.state = "finalized";
  }
  async publish(op: Operation) {
    const actor = await this.actors.load(op.actorId);
    if (op.kind === "versionUpload")
      await this.documents.require(actor, op.documentId, "addVersion");
    else if (actor.role === "viewer")
      fail(403, "FORBIDDEN", "Upload permission changed");
    if (!(await this.files.exists(op.finalKey)))
      fail(503, "FILE_MISSING", "Upload file is not available");
    return this.db.transaction(async (session) => {
      if (!(await this.repositories.operations.owned(op, "finalized", session)))
        fail(409, "UPLOAD_LEASE", "Upload no longer available");
      let number = 1;
      if (op.kind === "versionUpload") {
        const doc = await this.repositories.documents.activeRevision(
          op,
          session,
        );
        if (!doc)
          return fail(
            409,
            "DOCUMENT_CHANGED",
            "Document was deleted or restored during upload",
          );
        if (doc.type !== op.type)
          fail(
            415,
            "VERSION_TYPE",
            "New versions must keep the original file type",
          );
        requireAction(actor, doc, "addVersion", this.db.now());
        const updated = await this.repositories.documents.allocateVersion(
          op,
          this.db.now(),
          session,
        );
        if (!updated) return fail(409, "DOCUMENT_CHANGED", "Document changed");
        number = updated.versionCounter;
      } else
        await this.repositories.documents.insert(
          {
            _id: op.documentId,
            filename: op.filename!,
            normalizedFilename: op.filename!.toLowerCase(),
            ownerId: op.actorId,
            type: op.type!,
            latestVersionId: op.versionId!,
            versionCounter: 1,
            currentSize: op.size!,
            grants: [],
            state: "active",
            lifecycleRevision: 0,
            createdAt: this.db.now(),
            updatedAt: this.db.now(),
          },
          session,
        );
      await this.repositories.versions.insert(
        {
          _id: op.versionId!,
          documentId: op.documentId,
          number,
          storageKey: op.finalKey!,
          originalFilename: op.filename!,
          type: op.type!,
          size: op.size!,
          sha256: op.sha256!,
          uploadedBy: op.actorId,
          createdAt: this.db.now(),
        },
        session,
      );
      if (
        !(
          await this.repositories.operations.transition(
            op,
            ["finalized"],
            { state: "committed", updatedAt: this.db.now() },
            session,
          )
        ).matchedCount
      )
        fail(409, "UPLOAD_LEASE", "Upload ownership changed");
      return { _id: op.versionId!, documentId: op.documentId, number };
    });
  }
  async abort(op: Operation) {
    const current = await this.repositories.operations.owned(op);
    if (!current || current.state === "committed") return;
    if (
      !(
        await this.repositories.operations.transition(
          op,
          ["receiving", "staged", "finalized", "aborting"],
          { state: "aborting", updatedAt: this.db.now() },
        )
      ).matchedCount
    )
      return;
    if (op.versionId && (await this.repositories.versions.byId(op.versionId))) {
      await this.repositories.operations.patchOwned(op, {
        state: "committed",
        updatedAt: this.db.now(),
      });
      return;
    }
    await this.files.remove(op.stagingKey);
    await this.files.remove(op.finalKey);
    await this.repositories.operations.transition(op, ["aborting"], {
      state: "cleaned",
      updatedAt: this.db.now(),
    });
  }
  async repeatResult(op: Operation, info: FileInspection) {
    const fresh = await this.repositories.operations.byId(op._id);
    if (!fresh) fail(409, "UPLOAD_FAILED", "Upload record no longer available");
    if (
      fresh!.payloadFingerprint &&
      hash(JSON.stringify(info)) !== fresh!.payloadFingerprint
    )
      fail(
        409,
        "IDEMPOTENCY_MISMATCH",
        "This key was used with a different file",
      );
    if (fresh!.state === "committed")
      return {
        status: 200,
        body: { documentId: fresh!.documentId, versionId: fresh!.versionId },
      };
    if (["cleaned", "aborting"].includes(fresh!.state))
      fail(409, "UPLOAD_FAILED", "Use a new key to retry this failed upload");
    return { status: 202, body: { operationId: fresh!._id } };
  }
}
