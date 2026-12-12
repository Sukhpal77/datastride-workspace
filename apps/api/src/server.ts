import { MongoClient } from "mongodb";
import { createApp } from "./app.js";
import { Database } from "./config/database.js";
import { config } from "./config/environment.js";
import { ensureIndexes } from "./repositories/indexes.js";
import { logger } from "./utilities/logger.js";
async function start() {
  const cfg = config(),
    client = new MongoClient(cfg.MONGODB_URI);
  try {
    await client.connect();
    const db = new Database(client, client.db(), cfg);
    await ensureIndexes(db);
    const { app, files } = createApp(db);
    await files.init();
    const server = app.listen(cfg.PORT, "0.0.0.0", () =>
      logger.info("server_started", { port: cfg.PORT }),
    );
    server.on("error", () => {
      logger.error("server_listen_failed");
      void client.close().finally(() => {
        process.exitCode = 1;
      });
    });
    let closing = false;
    for (const signal of ["SIGTERM", "SIGINT"] as const)
      process.on(signal, () => {
        if (closing) return;
        closing = true;
        server.close(() => {
          void client
            .close()
            .then(() => process.exit(0))
            .catch(() => process.exit(1));
        });
        setTimeout(() => process.exit(1), 10000).unref();
      });
  } catch (error) {
    await client.close();
    throw error;
  }
}
void start().catch((error) => {
  logger.error("server_startup_failed", {
    errorType: error instanceof Error ? error.name : "unknown",
  });
  process.exitCode = 1;
});
