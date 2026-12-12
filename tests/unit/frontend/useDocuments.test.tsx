// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from "vitest";
import { renderHook, act, cleanup } from "@testing-library/react";
import { useDocuments } from "../../../apps/web/src/hooks/useDocuments";
import { documentsApi } from "../../../apps/web/src/services/documents.service";
import type { DocumentListResponse } from "../../../packages/contracts/src/index";
import { deferred } from "../../helpers/deferred";
const result = (filename: string): DocumentListResponse => ({
  items: [{ id: filename, filename, state: "active" }],
  total: 1,
  nextCursor: null,
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
describe("document request lifecycle", () => {
  it("ignores late responses from an earlier search", async () => {
    vi.useFakeTimers();
    const old = deferred<DocumentListResponse>(),
      fresh = deferred<DocumentListResponse>();
    vi.spyOn(documentsApi, "list")
      .mockReturnValueOnce(old.promise)
      .mockReturnValueOnce(fresh.promise);
    const report = vi.fn();
    const hook = renderHook(() => useDocuments("workspace", report));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    act(() => hook.result.current.search("new"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    await act(async () => fresh.resolve(result("new.txt")));
    await act(async () => old.resolve(result("old.txt")));
    expect(hook.result.current.items[0]?.filename).toBe("new.txt");
    expect(report).not.toHaveBeenCalled();
  });
  it("aborts the current request when unmounted", async () => {
    vi.useFakeTimers();
    let signal: AbortSignal | undefined;
    vi.spyOn(documentsApi, "list").mockImplementation((_query, current) => {
      signal = current;
      return new Promise(() => {});
    });
    const report = vi.fn();
    const hook = renderHook(() => useDocuments("workspace", report));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    hook.unmount();
    expect(signal?.aborted).toBe(true);
  });
});
