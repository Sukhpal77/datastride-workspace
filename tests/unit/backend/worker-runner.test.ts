import { it, expect, vi } from "vitest";
import {
  runWorker,
  waitForNextRun,
} from "../../../apps/api/src/jobs/worker-runner.js";
it("interrupts the scheduled wait immediately on shutdown", async () => {
  vi.useFakeTimers();
  const stop = new AbortController(),
    done = waitForNextRun(60000, stop.signal);
  stop.abort();
  await done;
  expect(vi.getTimerCount()).toBe(0);
  vi.useRealTimers();
});
it("executes jobs sequentially and stops without another tick", async () => {
  const stop = new AbortController();
  let active = 0,
    max = 0,
    calls = 0;
  await runWorker(
    async () => {
      active++;
      max = Math.max(max, active);
      await Promise.resolve();
      calls++;
      active--;
      stop.abort();
    },
    60000,
    stop.signal,
  );
  expect(calls).toBe(1);
  expect(max).toBe(1);
});
