import { ObjectId } from "mongodb";
import type { Database } from "../config/database.js";
import { fail } from "../errors/app-error.js";
import type { Grant, Link } from "../models/index.js";
import type { Repositories } from "../repositories/index.js";
import type { Actor } from "../types/actor.js";
import { hash, token } from "../utilities/crypto.js";
import type { DocumentService } from "./document.service.js";
export class SharingService {
  constructor(
    private db: Database,
    private repositories: Repositories,
    private documents: DocumentService,
  ) {}
  async grants(actor: Actor, id: ObjectId) {
    return {
      items: (await this.documents.require(actor, id, "manageGrants")).grants,
    };
  }
  async grant(actor: Actor, id: ObjectId, grant: Grant) {
    const doc = await this.documents.require(actor, id, "manageGrants");
    if (actor.role !== "admin" && grant.permission === "edit")
      fail(403, "FORBIDDEN", "Editors may grant view access only");
    await this.db.transaction(async (session) => {
      const target =
        grant.subjectType === "user"
          ? await this.repositories.users.byId(grant.subjectId, session)
          : await this.repositories.groups.byId(grant.subjectId, session);
      if (!target)
        fail(400, "INVALID_SUBJECT", "Sharing recipient does not exist");
      if (
        grant.subjectType === "user" &&
        grant.permission === "edit" &&
        "role" in target! &&
        target.role === "viewer"
      )
        fail(400, "VIEWER_EDIT", "Viewers cannot receive edit access");
      // A write on the group coordinates this grant with concurrent group deletion.
      if (
        grant.subjectType === "group" &&
        !(await this.repositories.groups.lockExisting(grant.subjectId, session))
          .matchedCount
      )
        fail(400, "INVALID_SUBJECT", "Sharing recipient does not exist");
      if (
        !(
          await this.repositories.documents.replaceGrant(
            doc,
            grant,
            this.db.now(),
            session,
          )
        ).matchedCount
      )
        fail(409, "DOCUMENT_CHANGED", "Document changed");
    });
    return grant;
  }
  async revokeGrant(
    actor: Actor,
    id: ObjectId,
    subject: Pick<Grant, "subjectType" | "subjectId">,
  ) {
    const doc = await this.documents.require(actor, id, "manageGrants");
    if (
      !(
        await this.repositories.documents.removeGrant(
          doc,
          subject,
          this.db.now(),
        )
      ).matchedCount
    )
      fail(409, "DOCUMENT_CHANGED", "Document changed");
  }
  async links(actor: Actor, id: ObjectId) {
    await this.documents.require(actor, id, "manageLinks");
    return { items: await this.repositories.links.active(id, this.db.now()) };
  }
  async createLink(actor: Actor, id: ObjectId, duration: number) {
    const doc = await this.documents.require(actor, id, "manageLinks");
    const raw = token();
    const link: Link = {
      _id: new ObjectId(),
      documentId: id,
      tokenHash: hash(raw),
      createdBy: actor.userId,
      createdAt: this.db.now(),
      expiresAt: new Date(+this.db.now() + duration * 1000),
    };
    await this.db.transaction(async (session) => {
      if (
        !(
          await this.repositories.documents.touchActive(
            doc,
            this.db.now(),
            session,
          )
        ).matchedCount
      )
        fail(409, "DOCUMENT_CHANGED", "Document changed");
      await this.repositories.links.insert(link, session);
    });
    return {
      id: link._id,
      url: `${this.db.cfg.APP_ORIGIN}/share/${raw}`,
      expiresAt: link.expiresAt,
    };
  }
  async revokeLink(actor: Actor, id: ObjectId, linkId: ObjectId) {
    await this.documents.require(actor, id, "manageLinks");
    if (
      !(await this.repositories.links.revoke(linkId, id, this.db.now()))
        .matchedCount
    )
      fail(404, "NOT_FOUND", "Link not found");
  }
  private async publicLink(raw: unknown) {
    if (typeof raw !== "string" || !/^[\w-]{43}$/.test(raw))
      return fail(404, "NOT_FOUND", "Link not found");
    const link = await this.repositories.links.byHash(hash(raw));
    if (!link) return fail(404, "NOT_FOUND", "Link not found");
    if (link.expiresAt <= this.db.now())
      fail(410, "LINK_EXPIRED", "Link expired");
    if (link.revokedAt) fail(410, "LINK_REVOKED", "Link revoked");
    const doc = await this.repositories.documents.byId(link.documentId);
    if (!doc || doc.state !== "active")
      return fail(410, "LINK_UNAVAILABLE", "Document no longer available");
    return { link, doc };
  }
  async publicMetadata(raw: unknown) {
    const { link, doc } = await this.publicLink(raw);
    const now = this.db.now();
    return {
      filename: doc.filename,
      type: doc.type,
      expiresAt: link.expiresAt,
      serverNow: now,
      remainingMs: Math.max(0, +link.expiresAt - +now),
    };
  }
  async publicContent(raw: unknown) {
    const { doc } = await this.publicLink(raw);
    const version = await this.repositories.versions.byId(
      doc.latestVersionId,
      doc._id,
    );
    if (!version)
      return fail(503, "FILE_UNAVAILABLE", "File temporarily unavailable");
    return { key: version.storageKey, filename: doc.filename, type: doc.type };
  }
}
