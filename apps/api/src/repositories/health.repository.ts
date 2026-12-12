import type { Db } from "mongodb";
export class HealthRepository {
  constructor(private db: Db) {}
  ping() {
    return this.db.command({ ping: 1 });
  }
  worker() {
    return this.db
      .collection<{ _id: string; lastSuccess: Date }>("workerHealth")
      .findOne({ _id: "worker" });
  }
  recordWorker(now: Date) {
    return this.db
      .collection<{ _id: string; lastSuccess: Date }>("workerHealth")
      .updateOne(
        { _id: "worker" },
        { $set: { lastSuccess: now } },
        { upsert: true },
      );
  }
}
