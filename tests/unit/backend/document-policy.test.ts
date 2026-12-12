import { ObjectId } from "mongodb";
import { describe, expect, it } from "vitest";
import type { Doc } from "../../../apps/api/src/models/index.js";
import {
  actions,
  effectiveGrant,
  permitted,
} from "../../../apps/api/src/policies/document.policy.js";
import type { Actor } from "../../../apps/api/src/types/actor.js";
import type { Role } from "../../../packages/contracts/src/index.js";
const now = new Date("2026-12-12T00:00:00Z");
const owner = new ObjectId(),
  other = new ObjectId(),
  group = new ObjectId();
function doc(state: Doc["state"] = "active"): Doc {
  return {
    _id: new ObjectId(),
    filename: "example.txt",
    normalizedFilename: "example.txt",
    ownerId: owner,
    type: "txt",
    latestVersionId: new ObjectId(),
    versionCounter: 1,
    currentSize: 3,
    grants: [],
    state,
    lifecycleRevision: 0,
    createdAt: now,
    updatedAt: now,
    ...(state === "trashed"
      ? {
          deletedAt: now,
          deletedBy: owner,
          purgeAfter: new Date(+now + 100000),
        }
      : {}),
  };
}
const allActive = [
  "readMetadata",
  "readContent",
  "readHistory",
  "addVersion",
  "manageGrants",
  "manageLinks",
  "trash",
];
describe("complete role/action policy matrix", () => {
  for (const role of ["admin", "editor", "viewer"] as Role[])
    for (const own of [true, false])
      for (const grant of ["none", "view", "edit"] as const)
        for (const state of ["active", "trashed", "purging"] as const)
          for (const action of actions) {
            it(`${role}, owner=${own}, grant=${grant}, ${state}, ${action}`, () => {
              const d = doc(state),
                a: Actor = { userId: own ? owner : other, role, groupIds: [] };
              if (grant !== "none")
                d.grants = [
                  {
                    subjectType: "user",
                    subjectId: a.userId,
                    permission: grant,
                  },
                ];
              let expected = false;
              const visible = role === "admin" || own || grant !== "none",
                manager = role === "admin" || (role === "editor" && own);
              if (state !== "purging" && visible) {
                if (action === "readMetadata") expected = true;
                else if (action === "readContent" || action === "readHistory")
                  expected = state === "active" || own || role === "admin";
                else if (role !== "viewer") {
                  if (state === "trashed")
                    expected =
                      manager && (action === "restore" || action === "purge");
                  else if (action === "addVersion")
                    expected = manager || grant === "edit";
                  else expected = manager && allActive.includes(action);
                }
              }
              expect(permitted(a, d, action, now)).toBe(expected);
            });
          }
});
it("combines direct/group grants and caps viewer edit", () => {
  const d = doc();
  d.grants = [
    { subjectType: "user", subjectId: other, permission: "view" },
    { subjectType: "group", subjectId: group, permission: "edit" },
  ];
  const a: Actor = { userId: other, role: "editor", groupIds: [group] };
  expect(effectiveGrant(a, d)).toBe("edit");
  expect(effectiveGrant({ ...a, role: "viewer" }, d)).toBe("view");
  expect(effectiveGrant({ ...a, groupIds: [] }, d)).toBe("view");
});
it("seven-day boundary denies even admin read/restore before physical deletion", () => {
  const d = doc("trashed");
  d.purgeAfter = now;
  for (const action of actions)
    expect(
      permitted({ userId: owner, role: "admin", groupIds: [] }, d, action, now),
    ).toBe(false);
});
