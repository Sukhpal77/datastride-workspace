import { logger } from "../utilities/logger.js";
export function waitForNextRun(milliseconds: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, milliseconds);
    signal.addEventListener("abort", done, { once: true });
  });
}
export async function runWorker(
  tick: () => Promise<void>,
  interval: number,
  signal: AbortSignal,
) {
  while (!signal.aborted) {
    try {
      await tick();
    } catch (error) {
      logger.error("worker_failure", {
        errorType: error instanceof Error ? error.name : "unknown",
      });
    }
    await waitForNextRun(interval, signal);
  }
}
