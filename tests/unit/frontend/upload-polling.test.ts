import { describe, it, expect, vi } from "vitest";
import { awaitUpload } from "../../../apps/web/src/services/upload-polling";
import type { OperationResponse } from "../../../packages/contracts/src/index";
const operation = (state: OperationResponse["state"]): OperationResponse => ({
  id: "job",
  state,
  documentId: "document",
});
describe("upload outcomes", () => {
  it("returns an immediately committed document without polling", async () => {
    const read = vi.fn();
    expect(await awaitUpload({ documentId: "done" }, { read })).toBe("done");
    expect(read).not.toHaveBeenCalled();
  });
  it("waits for publication", async () => {
    const read = vi
        .fn()
        .mockResolvedValueOnce(operation("finalized"))
        .mockResolvedValueOnce(operation("committed")),
      pause = vi.fn().mockResolvedValue(undefined);
    expect(await awaitUpload({ operationId: "job" }, { read, pause })).toBe(
      "document",
    );
    expect(read).toHaveBeenCalledTimes(2);
  });
  it.each(["cleaned", "aborting"] as const)(
    "rejects a %s upload",
    async (state) => {
      await expect(
        awaitUpload(
          { operationId: "job" },
          { read: async () => operation(state) },
        ),
      ).rejects.toThrow("Upload failed");
    },
  );
  it("does not report success when polling is exhausted", async () => {
    await expect(
      awaitUpload(
        { operationId: "job" },
        {
          attempts: 2,
          read: async () => operation("finalized"),
          pause: async () => {},
        },
      ),
    ).rejects.toMatchObject({ code: "OPERATION_PENDING" });
  });
  it("propagates lost authorization", async () => {
    await expect(
      awaitUpload(
        { operationId: "job" },
        {
          read: async () => {
            throw new Error("Access revoked");
          },
        },
      ),
    ).rejects.toThrow("Access revoked");
  });
});
