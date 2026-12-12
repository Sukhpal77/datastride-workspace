import { ObjectId } from "mongodb";
import { readFile, writeFile } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";
import { hash } from "../../apps/api/src/utilities/crypto.js";
import {
  api,
  asActor,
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
describe("file validation and versions", () => {
  it("handles overlapping multipart requests through the real HTTP boundary", async () => {
    const id = await upload();
    await grant(id, charlie, "edit");
    let arrived = 0;
    let release!: () => void;
    const barrier = new Promise<void>((r) => (release = r));
    const publish = api.services.uploads.publish.bind(api.services.uploads);
    const spy = vi
      .spyOn(api.services.uploads, "publish")
      .mockImplementation(async (op) => {
        if (++arrived === 2) release();
        await barrier;
        return publish(op);
      });
    try {
      const results = await Promise.all([
        mut(bob, "post", `/documents/${id}/versions`).attach(
          "file",
          Buffer.from("HTTP A"),
          "a.txt",
        ),
        mut(charlie, "post", `/documents/${id}/versions`).attach(
          "file",
          Buffer.from("HTTP B"),
          "b.txt",
        ),
      ]);
      expect(results.map((r) => r.status)).toEqual([201, 201]);
      expect(new Set(results.map((r) => r.body.number)).size).toBe(2);
      const versions = await c
        .versions()
        .find({ documentId: new ObjectId(id) })
        .toArray();
      expect(versions).toHaveLength(3);
      for (const v of versions)
        expect(hash(await readFile(api.files.file(v.storageKey)))).toBe(
          v.sha256,
        );
    } finally {
      spy.mockRestore();
    }
  });
  it("rejects empty/oversize/unsupported/spoofed/binary files and accepts supported types", async () => {
    for (const [data, name, status] of [
      [Buffer.alloc(0), "empty.txt", 400],
      [Buffer.alloc(5242881, 65), "big.txt", 413],
      [Buffer.from("abc"), "app.exe", 415],
      [Buffer.from("fake"), "fake.pdf", 415],
      [Buffer.from([0, 255]), "binary.csv", 415],
    ] as [Buffer, string, number][]) {
      expect(
        (await mut(bob, "post", "/documents").attach("file", data, name))
          .status,
        name,
      ).toBe(status);
    }
    expect(await c.docs().countDocuments()).toBe(0);
    expect(await c.versions().countDocuments()).toBe(0);
    await upload(bob, "%PDF-1.7\n%%EOF", "ok.pdf");
    await upload(bob, "a,b\n1,2", "ok.csv");
    await upload(bob, "hello", "ok.txt");
    expect(
      (
        await mut(bob, "post", "/documents").attach(
          "file",
          Buffer.alloc(5242880, 65),
          "max.txt",
        )
      ).status,
    ).toBe(201);
  });
  it("enforces viewer cap, editor ownership, admin edit grants, and inherited history rules", async () => {
    const id = await upload();
    expect(
      (
        await mut(david, "post", "/documents").attach(
          "file",
          Buffer.from("x"),
          "x.txt",
        )
      ).status,
    ).toBe(403);
    expect((await grant(id, david, "edit")).status).toBe(400);
    expect(
      (
        await mut(
          bob,
          "put",
          `/documents/${id}/grants/user/${charlie.id}`,
        ).send({ permission: "edit" })
      ).status,
    ).toBe(403);
    expect((await grant(id, charlie, "edit")).status).toBe(200);
    expect(
      (
        await mut(charlie, "post", `/documents/${id}/versions`).attach(
          "file",
          Buffer.from("new"),
          "new.txt",
        )
      ).status,
    ).toBe(201);
    expect((await mut(charlie, "delete", `/documents/${id}`)).status).toBe(403);
    expect(
      (
        await mut(
          charlie,
          "put",
          `/documents/${id}/grants/user/${david.id}`,
        ).send({ permission: "view" })
      ).status,
    ).toBe(403);
    expect(
      (await get(charlie, `/documents/${id}/versions`)).body.items,
    ).toHaveLength(2);
    expect(
      (
        await mut(bob, "post", `/documents/${id}/versions`).attach(
          "file",
          Buffer.from("a,b"),
          "wrong.csv",
        )
      ).status,
    ).toBe(415);
  });
  it("retains both overlapping uploads and valid immutable files", async () => {
    const id = await upload();
    await grant(id, charlie, "edit");
    const a = await api.services.uploads.begin(
      await asActor(bob),
      new ObjectId(id),
    );
    const b = await api.services.uploads.begin(
      await asActor(charlie),
      new ObjectId(id),
    );
    for (const [op, value] of [
      [a.op, "version a"],
      [b.op, "version b"],
    ] as const) {
      await writeFile(api.files.file(op.stagingKey!), value);
      await api.services.uploads.stage(
        op,
        await api.files.inspect(op.stagingKey!, "v.txt"),
      );
      await api.services.uploads.finalize(op);
    }
    const results = await Promise.all([
      api.services.uploads.publish(a.op),
      api.services.uploads.publish(b.op),
    ]);
    expect(new Set(results.map((r) => r.number)).size).toBe(2);
    const versions = await c
      .versions()
      .find({ documentId: new ObjectId(id) })
      .sort({ number: 1 })
      .toArray();
    expect(versions.map((v) => v.number)).toEqual([1, 2, 3]);
    for (const v of versions)
      expect(hash(await readFile(api.files.file(v.storageKey)))).toBe(v.sha256);
    expect(
      (await c
        .docs()
        .findOne({ _id: new ObjectId(id) }))!.latestVersionId.equals(
        versions[2]._id,
      ),
    ).toBe(true);
    expect((await get(bob, `/documents/${id}/content`)).status).toBe(200);
  });
  it("idempotent retries do not duplicate and reject changed payload", async () => {
    const key = "retry-key-12345";
    const first = await mut(bob, "post", "/documents")
      .set("Idempotency-Key", key)
      .attach("file", Buffer.from("same"), "x.txt");
    expect(first.status).toBe(201);
    const repeat = await mut(bob, "post", "/documents")
      .set("Idempotency-Key", key)
      .attach("file", Buffer.from("same"), "x.txt");
    expect(repeat.status).toBe(200);
    expect(repeat.body.documentId).toBe(first.body.documentId);
    expect(
      (
        await mut(bob, "post", "/documents")
          .set("Idempotency-Key", key)
          .attach("file", Buffer.from("different"), "x.txt")
      ).status,
    ).toBe(409);
    expect(await c.versions().countDocuments()).toBe(1);
  });
});
