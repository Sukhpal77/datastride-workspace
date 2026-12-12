import { DOCUMENT_ACTIONS } from "../../../../packages/contracts/src/constants.js";
import { fail } from "../errors/app-error.js";
import type { Doc } from "../models/index.js";
import type { Actor } from "../types/actor.js";
import { same } from "../utilities/ids.js";
export const actions = DOCUMENT_ACTIONS;
export type Action = (typeof actions)[number];
export function effectiveGrant(a: Actor, d: Doc): "none" | "view" | "edit" {
  const grants = d.grants.filter((g) =>
    g.subjectType === "user"
      ? same(g.subjectId, a.userId)
      : a.groupIds.some((id) => same(id, g.subjectId)),
  );
  if (!grants.length) return "none";
  return a.role !== "viewer" && grants.some((g) => g.permission === "edit")
    ? "edit"
    : "view";
}
export function visibleFilter(a: Actor) {
  return a.role === "admin"
    ? {}
    : {
        $or: [
          { ownerId: a.userId },
          {
            grants: {
              $elemMatch: { subjectType: "user", subjectId: a.userId },
            },
          },
          {
            grants: {
              $elemMatch: {
                subjectType: "group",
                subjectId: { $in: a.groupIds },
              },
            },
          },
        ],
      };
}
export function permitted(
  a: Actor,
  d: Doc,
  action: Action,
  now: Date,
): boolean {
  const owner = same(a.userId, d.ownerId),
    admin = a.role === "admin",
    manager = admin || (owner && a.role === "editor");
  if (d.state === "purging" || (d.purgeAfter && d.purgeAfter <= now))
    return false;
  const grant = effectiveGrant(a, d);
  if (!admin && !owner && grant === "none") return false;
  if (action === "readMetadata") return true;
  if (action === "readContent" || action === "readHistory")
    return d.state === "active" || admin || owner;
  if (a.role === "viewer") return false;
  if (action === "restore" || action === "purge")
    return manager && d.state === "trashed";
  if (d.state !== "active") return false;
  if (action === "addVersion") return manager || grant === "edit";
  return manager;
}
export function requireAction(a: Actor, d: Doc, action: Action, now: Date) {
  if (!permitted(a, d, "readMetadata", now))
    fail(404, "NOT_FOUND", "Document not found");
  if (!permitted(a, d, action, now))
    fail(403, "FORBIDDEN", "This action is not permitted");
}
export function capabilities(a: Actor, d: Doc, now: Date) {
  return Object.fromEntries(
    actions.map((action) => [action, permitted(a, d, action, now)]),
  );
}
