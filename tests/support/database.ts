import { Database } from "../../apps/api/src/config/database.js";
import type {
  Doc,
  Group,
  Link,
  Operation,
  Session,
  User,
  Version,
} from "../../apps/api/src/models/index.js";
import { createRepositories } from "../../apps/api/src/repositories/index.js";
import { ActorService } from "../../apps/api/src/services/actor.service.js";
// Direct collection access is restricted to test setup/assertions.
export class Context extends Database {
  users = () => this.db.collection<User>("users");
  docs = () => this.db.collection<Doc>("documents");
  groups = () => this.db.collection<Group>("groups");
  sessions = () => this.db.collection<Session>("sessions");
  versions = () => this.db.collection<Version>("versions");
  links = () => this.db.collection<Link>("shareLinks");
  ops = () => this.db.collection<Operation>("fileOperations");
  actor = (id: import("mongodb").ObjectId) =>
    new ActorService(createRepositories(this.db)).load(id);
}
