import type { Database } from "./config/database.js";
import { createRepositories } from "./repositories/index.js";
import { ActorService } from "./services/actor.service.js";
import { AdminService } from "./services/admin.service.js";
import { AuthService } from "./services/auth.service.js";
import { DocumentService } from "./services/document.service.js";
import { HealthService } from "./services/health.service.js";
import { PurgeService } from "./services/purge.service.js";
import { RecoveryService } from "./services/recovery.service.js";
import { SharingService } from "./services/sharing.service.js";
import { UploadService } from "./services/upload.service.js";
import { LocalFileStorage } from "./storage/local-file-storage.js";
export function bootstrap(db: Database) {
  const repositories = createRepositories(db.db),
    files = new LocalFileStorage(db.cfg.STORAGE_ROOT);
  const actors = new ActorService(repositories),
    auth = new AuthService(db, repositories, actors),
    documents = new DocumentService(db, repositories),
    admin = new AdminService(db, repositories),
    sharing = new SharingService(db, repositories, documents);
  const uploads = new UploadService(db, repositories, files, actors, documents),
    purge = new PurgeService(db, repositories, files, documents, uploads),
    recovery = new RecoveryService(db, repositories, files, uploads, purge),
    health = new HealthService(db, repositories, files);
  return {
    files,
    services: {
      actors,
      auth,
      documents,
      admin,
      sharing,
      uploads,
      purge,
      recovery,
      health,
    },
  };
}
export type Application = ReturnType<typeof bootstrap>;
