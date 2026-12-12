import { ObjectId } from "mongodb";
import request from "supertest";
import { describe, expect, it } from "vitest";
import {
  alice,
  api,
  bob,
  c,
  clock,
  david,
  get,
  grant,
  mut,
  setupApiSuite,
  login,
  upload,
} from "../fixtures/api.fixture.js";
setupApiSuite();
describe("trash and public links", () => {
  it("exposes only tombstones, preserves sharing/versions, and never revives links", async () => {
    const id = await upload();
    await grant(id, david);
    const link = await mut(bob, "post", `/documents/${id}/links`).send({
      durationSeconds: 900,
    });
    const raw = link.body.url.split("/").pop();
    expect(
      (await request(api.app).get("/api/public/links/" + raw)).status,
    ).toBe(200);
    expect((await mut(bob, "delete", `/documents/${id}`)).status).toBe(200);
    const d = await get(david, `/documents/${id}`);
    expect(Object.keys(d.body).sort()).toEqual([
      "deletedAt",
      "deletedBy",
      "filename",
      "id",
      "state",
    ]);
    for (const route of ["/content", "/versions"])
      expect((await get(david, `/documents/${id}${route}`)).status).toBe(403);
    expect((await get(bob, `/documents/${id}/content`)).status).toBe(200);
    expect(
      (await request(api.app).get("/api/public/links/" + raw)).status,
    ).toBe(410);
    expect((await mut(bob, "post", `/documents/${id}/restore`)).status).toBe(
      200,
    );
    expect((await get(david, `/documents/${id}/content`)).status).toBe(200);
    expect(
      (await request(api.app).get("/api/public/links/" + raw)).status,
    ).toBe(410);
  });
  it("expires and revokes public links using server time, with no authenticated privileges", async () => {
    const id = await upload();
    const l = await mut(bob, "post", `/documents/${id}/links`).send({
      durationSeconds: 900,
    });
    const raw = l.body.url.split("/").pop();
    expect(
      (await request(api.app).get("/api/public/links/" + raw + "/content"))
        .status,
    ).toBe(200);
    expect((await request(api.app).get("/api/documents/" + id)).status).toBe(
      401,
    );
    clock.advance(900000);
    expect(
      (await request(api.app).get("/api/public/links/" + raw)).body.error.code,
    ).toBe("LINK_EXPIRED");
    expect(
      (await request(api.app).get("/api/public/links/" + raw + "/content"))
        .status,
    ).toBe(410);
    const l2 = await mut(bob, "post", `/documents/${id}/links`).send({
      durationSeconds: 3600,
    });
    await mut(bob, "delete", `/documents/${id}/links/${l2.body.id}`);
    expect(
      (
        await request(api.app).get(
          "/api/public/links/" + l2.body.url.split("/").pop(),
        )
      ).body.error.code,
    ).toBe("LINK_REVOKED");
  });
  it("enforces seven days before cleanup and purges files/metadata", async () => {
    const id = await upload();
    const v = (await c.versions().findOne({ documentId: new ObjectId(id) }))!;
    await mut(bob, "delete", `/documents/${id}`);
    clock.advance(7 * 86400000);
    expect((await get(bob, `/documents/${id}/content`)).status).toBe(401); // absolute sessions also expire
    const activeBob = await login("bob");
    expect((await get(activeBob, `/documents/${id}`)).status).toBe(404);
    expect(
      (await mut(activeBob, "post", `/documents/${id}/restore`)).status,
    ).toBe(404);
    await api.services.recovery.tick();
    expect(await c.docs().countDocuments({ _id: new ObjectId(id) })).toBe(0);
    expect(
      await c.versions().countDocuments({ documentId: new ObjectId(id) }),
    ).toBe(0);
    expect(await api.files.exists(v.storageKey)).toBe(false);
  });
  it("viewer owner retains trash content but cannot restore", async () => {
    const id = await upload();
    await mut(bob, "delete", `/documents/${id}`);
    await mut(alice, "patch", `/users/${bob.id}/role`).send({ role: "viewer" });
    expect((await get(bob, `/documents/${id}/content`)).status).toBe(200);
    expect((await mut(bob, "post", `/documents/${id}/restore`)).status).toBe(
      403,
    );
  });
});
