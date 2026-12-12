import { ObjectId } from "mongodb";
import { describe, expect, it } from "vitest";
import {
  alice,
  bob,
  c,
  charlie,
  david,
  get,
  grant,
  mut,
  setupApiSuite,
  upload,
} from "../fixtures/api.fixture.js";
setupApiSuite();
describe("live access changes and groups", () => {
  it("does not leave a dangling group grant during concurrent deletion", async () => {
    const id = await upload();
    const group = await mut(alice, "post", "/groups").send({
      name: "Concurrent group",
      memberIds: [charlie.id],
    });
    const gid = group.body._id;
    const [share, deleted] = await Promise.all([
      mut(alice, "put", `/documents/${id}/grants/group/${gid}`).send({
        permission: "view",
      }),
      mut(alice, "delete", `/groups/${gid}`),
    ]);
    expect([200, 400]).toContain(share.status);
    expect(deleted.status).toBe(204);
    expect(await c.groups().findOne({ _id: new ObjectId(gid) })).toBeNull();
    expect(
      (await c.docs().findOne({ _id: new ObjectId(id) }))?.grants.some(
        (grant) => grant.subjectId.equals(new ObjectId(gid)),
      ),
    ).toBe(false);
  });
  it("does not expose upload operation results after a collaborator loses access", async () => {
    const id = await upload();
    await grant(id, charlie, "edit");
    const uploaded = await mut(
      charlie,
      "post",
      `/documents/${id}/versions`,
    ).attach("file", Buffer.from("collaborator"), "c.txt");
    expect(uploaded.status).toBe(201);
    const op = (await c.ops().findOne({
      documentId: new ObjectId(id),
      actorId: new ObjectId(charlie.id),
    }))!;
    expect((await get(bob, `/operations/${op._id}`)).status).toBe(404);
    await mut(alice, "delete", `/documents/${id}/grants/user/${charlie.id}`);
    expect((await get(charlie, `/operations/${op._id}`)).status).toBe(404);
  });
  it("applies role changes in an existing session and prevents final admin demotion", async () => {
    const id = await upload();
    expect(
      (
        await mut(alice, "patch", `/users/${bob.id}/role`).send({
          role: "viewer",
        })
      ).status,
    ).toBe(200);
    expect((await get(bob, `/documents/${id}`)).status).toBe(200);
    expect((await mut(bob, "delete", `/documents/${id}`)).status).toBe(403);
    expect(
      (
        await mut(bob, "post", `/documents/${id}/versions`).attach(
          "file",
          Buffer.from("x"),
          "x.txt",
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await mut(alice, "patch", `/users/${alice.id}/role`).send({
          role: "editor",
        })
      ).body.error.code,
    ).toBe("LAST_ADMIN");
  });
  it("removes inherited access immediately while preserving independent grants", async () => {
    const id = await upload();
    const g = await mut(alice, "post", "/groups").send({
      name: "Team",
      memberIds: [charlie.id, david.id],
    });
    expect(g.status).toBe(201);
    const gid = g.body._id;
    expect(
      (
        await mut(alice, "put", `/documents/${id}/grants/group/${gid}`).send({
          permission: "edit",
        })
      ).status,
    ).toBe(200);
    expect((await get(david, `/documents/${id}/content`)).status).toBe(200);
    expect(
      (
        await mut(david, "post", `/documents/${id}/versions`).attach(
          "file",
          Buffer.from("x"),
          "x.txt",
        )
      ).status,
    ).toBe(403);
    expect(
      (await mut(alice, "delete", `/groups/${gid}/members/${charlie.id}`))
        .status,
    ).toBe(204);
    expect((await get(charlie, `/documents/${id}`)).status).toBe(404);
    await grant(id, charlie);
    expect((await get(charlie, `/documents/${id}`)).status).toBe(200);
    await mut(alice, "delete", `/groups/${gid}`);
    expect((await get(david, `/documents/${id}`)).status).toBe(404);
    expect((await get(charlie, `/documents/${id}`)).status).toBe(200);
  });
  it("serializes concurrent admin demotions", async () => {
    await mut(alice, "patch", `/users/${bob.id}/role`).send({ role: "admin" });
    const results = await Promise.all([
      mut(alice, "patch", `/users/${alice.id}/role`).send({ role: "viewer" }),
      mut(bob, "patch", `/users/${bob.id}/role`).send({ role: "viewer" }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await c.users().countDocuments({ role: "admin" })).toBe(1);
  });
});
