import type { ObjectId } from "mongodb";
import { fail } from "../errors/app-error.js";
import type { Repositories } from "../repositories/index.js";
import type { Actor } from "../types/actor.js";
export class ActorService {
  constructor(private repositories: Repositories) {}
  async load(id: ObjectId): Promise<Actor> {
    const user = await this.repositories.users.byId(id);
    if (!user) return fail(401, "UNAUTHENTICATED", "Please sign in");
    const groups = await this.repositories.groups.memberships(id);
    return { userId: id, role: user.role, groupIds: groups.map((g) => g._id) };
  }
}
