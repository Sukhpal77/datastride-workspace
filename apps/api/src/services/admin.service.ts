import { ObjectId } from "mongodb";
import type { Role } from "../../../../packages/contracts/src/index.js";
import type { Database } from "../config/database.js";
import { fail } from "../errors/app-error.js";
import type { Repositories } from "../repositories/index.js";
import type { Actor } from "../types/actor.js";
export class AdminService {
  constructor(
    private db: Database,
    private repositories: Repositories,
  ) {}
  private requireAdmin(actor: Actor) {
    if (actor.role !== "admin") fail(403, "FORBIDDEN", "Admin access required");
  }
  private requireEditor(actor: Actor) {
    if (actor.role === "viewer")
      fail(403, "FORBIDDEN", "Editor access required");
  }
  async users(actor: Actor) {
    this.requireEditor(actor);
    return { items: await this.repositories.users.directory() };
  }
  async role(actor: Actor, id: ObjectId, role: Role) {
    this.requireAdmin(actor);
    await this.db.transaction(async (session) => {
      await this.repositories.users.lockRoles(session);
      const user = await this.repositories.users.byId(id, session);
      if (!user) return fail(404, "NOT_FOUND", "User not found");
      if (
        user.role === "admin" &&
        role !== "admin" &&
        (await this.repositories.users.countAdmins(session)) <= 1
      )
        fail(409, "LAST_ADMIN", "At least one admin is required");
      await this.repositories.users.changeRole(
        id,
        role,
        this.db.now(),
        session,
      );
    });
    return { id, role };
  }
  async groups(actor: Actor) {
    this.requireEditor(actor);
    return {
      items: await this.repositories.groups.directory(actor.role === "admin"),
    };
  }
  async createGroup(actor: Actor, name: string, ids: ObjectId[]) {
    this.requireAdmin(actor);
    const memberIds = [
      ...new Map(ids.map((id) => [id.toHexString(), id])).values(),
    ];
    if (
      (await this.repositories.users.countExisting(memberIds)) !==
      memberIds.length
    )
      fail(400, "INVALID_MEMBER", "Unknown group member");
    const group = {
      _id: new ObjectId(),
      name,
      nameNormalized: name.toLowerCase(),
      memberIds,
      createdAt: this.db.now(),
      updatedAt: this.db.now(),
    };
    await this.repositories.groups.insert(group);
    return group;
  }
  async renameGroup(actor: Actor, id: ObjectId, name: string) {
    this.requireAdmin(actor);
    const group = await this.repositories.groups.rename(
      id,
      name,
      this.db.now(),
    );
    if (!group) return fail(404, "NOT_FOUND", "Group not found");
    return group;
  }
  async deleteGroup(actor: Actor, id: ObjectId) {
    this.requireAdmin(actor);
    await this.db.transaction(async (session) => {
      if (!(await this.repositories.groups.delete(id, session)).deletedCount)
        fail(404, "NOT_FOUND", "Group not found");
      await this.repositories.documents.removeGroupGrants(id, session);
    });
  }
  async member(actor: Actor, id: ObjectId, userId: ObjectId, include: boolean) {
    this.requireAdmin(actor);
    if (!(await this.repositories.users.byId(userId)))
      fail(400, "INVALID_MEMBER", "User not found");
    if (
      !(
        await this.repositories.groups.setMember(
          id,
          userId,
          include,
          this.db.now(),
        )
      ).matchedCount
    )
      fail(404, "NOT_FOUND", "Group not found");
  }
}
