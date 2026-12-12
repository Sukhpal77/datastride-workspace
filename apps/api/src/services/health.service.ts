import type { Database } from "../config/database.js";
import type { Repositories } from "../repositories/index.js";
import type { LocalFileStorage } from "../storage/local-file-storage.js";
export class HealthService {
  constructor(
    private db: Database,
    private repositories: Repositories,
    private files: LocalFileStorage,
  ) {}
  async ready() {
    try {
      await this.repositories.health.ping();
      await this.files.check();
      const worker = await this.repositories.health.worker();
      return (
        !!worker &&
        +this.db.now() - +worker.lastSuccess <=
          Math.max(180000, this.db.cfg.PURGE_INTERVAL_SECONDS * 3000)
      );
    } catch {
      return false;
    }
  }
}
