import { ObjectId } from "mongodb";
import request from "supertest";
import { describe, expect, it } from "vitest";
import {
  alice,
  api,
  bob,
  c,
  charlie,
  david,
  get,
  mut,
  setupApiSuite,
  origin,
  upload,
} from "../fixtures/api.fixture.js";
setupApiSuite();
describe("authentication and API isolation", () => {
  it("enforces sessions, origin, CSRF and safe errors", async () => {
    expect((await request(api.app).get("/api/documents")).status).toBe(401);
    expect(
      (
        await request(api.app)
          .post("/api/auth/login")
          .send({ email: "x@y.com", password: "no" })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(api.app)
          .post("/api/documents")
          .set("Cookie", david.cookie)
          .set("Origin", origin)
      ).status,
    ).toBe(403);
    expect((await get(bob, "/documents/not-an-id")).status).toBe(400);
    expect(
      (
        await request(api.app)
          .post("/api/auth/login")
          .set("Origin", origin)
          .send({ email: "bob@datastride.local", password: "wrong" })
      ).body.error.code,
    ).toBe("INVALID_LOGIN");
  });
  it("makes guessed identifiers invisible through every document route and counts", async () => {
    const id = await upload();
    const v = (await c.versions().findOne({ documentId: new ObjectId(id) }))!;
    for (const suffix of [
      "",
      "/content",
      "/versions",
      `/versions/${v._id}/content`,
      "/grants",
      "/links",
    ])
      expect(
        (await get(charlie, `/documents/${id}${suffix}`)).status,
        suffix,
      ).toBe(404);
    for (const suffix of [
      "",
      "/permanent",
      "/grants/user/" + charlie.id,
      "/links/" + new ObjectId(),
    ])
      expect(
        (await mut(charlie, "delete", `/documents/${id}${suffix}`)).status,
      ).toBe(404);
    for (const suffix of ["/restore", "/links", "/versions"])
      expect(
        (await mut(charlie, "post", `/documents/${id}${suffix}`).send({}))
          .status,
      ).toBe(404);
    expect((await get(charlie, "/documents?q=example")).body).toMatchObject({
      items: [],
      total: 0,
    });
    expect((await get(alice, "/documents")).body.total).toBe(1);
  });
  it("filters literal filenames/type and paginates with authorized counts", async () => {
    await upload(bob, "one", "a[1].txt");
    await upload(bob, "two", "other.csv");
    expect((await get(bob, "/documents?q=%5B1%5D")).body.total).toBe(1);
    expect((await get(bob, "/documents?type=csv")).body.total).toBe(1);
    const p = await get(bob, "/documents?limit=1");
    expect(p.body.total).toBe(2);
    expect(p.body.nextCursor).toBeTruthy();
    expect(
      (await get(bob, "/documents?limit=1&cursor=" + p.body.nextCursor)).body
        .items,
    ).toHaveLength(1);
  });
  it("central wrapper covers all protected routes and viewers cannot use admin directories", async () => {
    expect(api.routes.length).toBeGreaterThan(25);
    for (const r of api.routes) {
      const url = r.path.replace(/:[A-Za-z]+/g, new ObjectId().toHexString());
      expect(
        (await request(api.app)[r.method as "get"]("/api" + url)).status,
        `${r.method} ${r.path}`,
      ).toBe(401);
    }
    for (const url of ["/users", "/groups"])
      expect((await get(david, url)).status).toBe(403);
  });
});
