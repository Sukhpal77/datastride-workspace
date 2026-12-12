import type { Db } from "mongodb";
import { DocumentRepository } from "./document.repository.js";
import { GroupRepository } from "./group.repository.js";
import { HealthRepository } from "./health.repository.js";
import { LinkRepository } from "./link.repository.js";
import { OperationRepository } from "./operation.repository.js";
import { SessionRepository } from "./session.repository.js";
import { UserRepository } from "./user.repository.js";
import { VersionRepository } from "./version.repository.js";
export function createRepositories(db: Db) {
  return {
    users: new UserRepository(db),
    sessions: new SessionRepository(db),
    documents: new DocumentRepository(db),
    groups: new GroupRepository(db),
    versions: new VersionRepository(db),
    links: new LinkRepository(db),
    operations: new OperationRepository(db),
    health: new HealthRepository(db),
  };
}
export type Repositories = ReturnType<typeof createRepositories>;
