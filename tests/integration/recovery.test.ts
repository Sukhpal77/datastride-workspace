import { ObjectId } from "mongodb";
import { writeFile } from "node:fs/promises";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import {
  api,
  asActor,
  bob,
  c,
  clock,
  get,
  mut,
  setupApiSuite,
  upload,
} from "../fixtures/api.fixture.js";
setupApiSuite();
describe("durable recovery", () => {
  it("never cleans a committed file after a lost response and retries partial purge", async () => {
    const id = await upload();
    await mut(bob, "post", `/documents/${id}/versions`).attach(
      "file",
      Buffer.from("second"),
      "v.txt",
    );
    const committed = (await c
      .ops()
      .findOne({ documentId: new ObjectId(id), state: "committed" }))!;
    await api.services.uploads.abort({ ...committed, state: "finalized" });
    expect(await api.files.exists(committed.finalKey)).toBe(true);
    await mut(bob, "delete", `/documents/${id}`);
    await api.services.purge.start(new ObjectId(id), await asActor(bob));
    const remove = api.files.remove.bind(api.files);
    let attempts = 0;
    const spy = vi
      .spyOn(api.files, "remove")
      .mockImplementation(async (key) => {
        if (++attempts === 2) throw new Error("Injected filesystem failure");
        await remove(key);
      });
    try {
      await api.services.recovery.tick();
    } finally {
      spy.mockRestore();
    }
    expect((await c.docs().findOne({ _id: new ObjectId(id) }))?.state).toBe(
      "purging",
    );
    expect((await get(bob, `/documents/${id}/content`)).status).toBe(404);
    clock.advance(31000);
    await api.services.recovery.tick();
    expect(await c.docs().findOne({ _id: new ObjectId(id) })).toBeNull();
    expect(
      await c.versions().countDocuments({ documentId: new ObjectId(id) }),
    ).toBe(0);
  });
  it("recovers rename-before-state-update and cleans incomplete receiving files", async () => {
    const a = await api.services.uploads.begin(await asActor(bob));
    await writeFile(api.files.file(a.op.stagingKey!), "recover me");
    await api.services.uploads.stage(
      a.op,
      await api.files.inspect(a.op.stagingKey!, "recover.txt"),
    );
    await import("node:fs/promises").then((fs) =>
      fs.rename(
        api.files.file(a.op.stagingKey!),
        api.files.file(a.op.finalKey!),
      ),
    );
    const b = await api.services.uploads.begin(await asActor(bob));
    await writeFile(api.files.file(b.op.stagingKey!), "partial");
    clock.advance(31000);
    await api.services.recovery.tick();
    expect((await c.ops().findOne({ _id: a.op._id }))?.state).toBe("committed");
    expect((await c.ops().findOne({ _id: b.op._id }))?.state).toBe("cleaned");
    expect(await api.files.exists(b.op.stagingKey)).toBe(false);
  });
  it("does not recover uploads after permission or lifecycle changes and fences stalled processes", async () => {
    const id = await upload();
    const a = await api.services.uploads.begin(
      await asActor(bob),
      new ObjectId(id),
    );
    await writeFile(api.files.file(a.op.stagingKey!), "later");
    await api.services.uploads.stage(
      a.op,
      await api.files.inspect(a.op.stagingKey!, "v.txt"),
    );
    await api.services.uploads.finalize(a.op);
    await mut(bob, "delete", `/documents/${id}`);
    clock.advance(31000);
    await api.services.recovery.tick();
    expect((await c.ops().findOne({ _id: a.op._id }))?.state).toBe("cleaned");
    await expect(api.services.uploads.publish(a.op)).rejects.toThrow();
    expect(
      await c.versions().countDocuments({ documentId: new ObjectId(id) }),
    ).toBe(1);
  });
  it("resumes interrupted purge and handles already removed files", async () => {
    const id = await upload();
    const v = (await c.versions().findOne({ documentId: new ObjectId(id) }))!;
    await mut(bob, "delete", `/documents/${id}`);
    await api.services.purge.start(new ObjectId(id), await asActor(bob));
    await api.files.remove(v.storageKey);
    await api.services.recovery.tick();
    expect(await c.docs().findOne({ _id: new ObjectId(id) })).toBeNull();
    expect(
      (await c.ops().findOne({ documentId: new ObjectId(id), kind: "purge" }))
        ?.state,
    ).toBe("completed");
  });
  it("serves readiness only after worker progress and upload bytes remain private", async () => {
    expect((await request(api.app).get("/api/health/ready")).status).toBe(503);
    await api.services.recovery.tick();
    expect((await request(api.app).get("/api/health/ready")).status).toBe(200);
    expect((await request(api.app).get("/api/files/anything")).status).toBe(
      404,
    );
  });
});
