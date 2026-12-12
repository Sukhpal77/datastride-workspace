import { MongoClient } from "mongodb";
import { bootstrap } from "./bootstrap.js";
import { Database } from "./config/database.js";
import { config } from "./config/environment.js";
import { runWorker } from "./jobs/worker-runner.js";
import { logger } from "./utilities/logger.js";
async function start() {
  const cfg = config(),
    client = new MongoClient(cfg.MONGODB_URI);
  try {
    await client.connect();
    const application = bootstrap(new Database(client, client.db(), cfg));
    await application.files.init();
    const stop = new AbortController();
    for (const signal of ["SIGINT", "SIGTERM"] as const)
      process.on(signal, () => stop.abort());
    await runWorker(
      () => application.services.recovery.tick(),
      cfg.PURGE_INTERVAL_SECONDS * 1000,
      stop.signal,
    );
  } finally {
    await client.close();
  }
}
void start().catch((error) => {
  logger.error("worker_startup_failed", {
    errorType: error instanceof Error ? error.name : "unknown",
  });
  process.exitCode = 1;
});
