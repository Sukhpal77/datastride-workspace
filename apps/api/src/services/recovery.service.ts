import type { Database } from "../config/database.js";
import {
  DAY_MS,
  HEARTBEAT_MS,
  JOB_BATCH_SIZE,
} from "../constants/lifecycle.js";
import { AppError } from "../errors/app-error.js";
import type { Repositories } from "../repositories/index.js";
import type { LocalFileStorage } from "../storage/local-file-storage.js";
import { logger } from "../utilities/logger.js";
import type { PurgeService } from "./purge.service.js";
import type { UploadService } from "./upload.service.js";
export class RecoveryService {
  constructor(
    private db: Database,
    private repositories: Repositories,
    private files: LocalFileStorage,
    private uploads: UploadService,
    private purge: PurgeService,
  ) {}
  async tick() {
    for await (const doc of this.repositories.documents.expired(this.db.now()))
      await this.purge.start(doc._id);
    for (let i = 0; i < JOB_BATCH_SIZE; i++) {
      const op = await this.repositories.operations.claimNext(this.db.now());
      if (!op) break;
      const heartbeat = setInterval(() => {
        void this.repositories.operations
          .heartbeat(op, this.db.now())
          .catch((error) =>
            logger.error("job_heartbeat_failed", {
              operationId: op._id.toHexString(),
              errorType: error instanceof Error ? error.name : "unknown",
            }),
          );
      }, HEARTBEAT_MS);
      try {
        if (op.kind === "purge") await this.purge.finish(op);
        else if (
          op.versionId &&
          (await this.repositories.versions.byId(op.versionId))
        )
          await this.repositories.operations.patchOwned(op, {
            state: "committed",
            updatedAt: this.db.now(),
          });
        else if (op.state === "receiving" || op.state === "aborting")
          await this.uploads.abort(op);
        else {
          try {
            if (op.state === "staged") await this.uploads.finalize(op);
            const info = await this.files.inspect(op.finalKey!, op.filename!);
            if (info.sha256 !== op.sha256) throw new Error("Checksum mismatch");
            await this.uploads.publish(op);
          } catch (error) {
            if (error instanceof AppError && error.status < 500)
              await this.uploads.abort(op);
            else throw error;
          }
        }
      } catch (error) {
        logger.error("job_failed", {
          operationId: op._id.toHexString(),
          attempts: op.attempts,
          errorType: error instanceof Error ? error.name : "unknown",
        });
        await this.repositories.operations.patchOwned(op, {
          lastErrorCode:
            error instanceof AppError ? error.code : "RECOVERY_ERROR",
          nextAttemptAt: new Date(
            +this.db.now() +
              Math.min(300000, 1000 * 2 ** Math.min(op.attempts, 8)),
          ),
          leaseUntil: this.db.now(),
        });
      } finally {
        clearInterval(heartbeat);
      }
    }
    await this.repositories.operations.expireCompleted(this.db.now());
    for await (const key of this.files.staleKeys(
      new Date(+this.db.now() - DAY_MS),
    )) {
      if (
        !(await this.repositories.versions.byKey(key)) &&
        !(await this.repositories.operations.references(key))
      )
        await this.files.remove(key);
    }
    await this.repositories.health.recordWorker(this.db.now());
  }
}
