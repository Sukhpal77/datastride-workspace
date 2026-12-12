import { MongoClient, type ClientSession, type Db } from "mongodb";
import type { Config } from "./environment.js";
export class Database {
  constructor(
    public readonly client: MongoClient,
    public readonly db: Db,
    public readonly cfg: Config,
    public readonly now: () => Date = () => new Date(),
  ) {}
  async transaction<T>(
    work: (session: ClientSession) => Promise<T>,
  ): Promise<T> {
    const session = this.client.startSession();
    try {
      return await session.withTransaction(() => work(session), {
        readConcern: { level: "snapshot" },
        writeConcern: { w: "majority" },
        readPreference: "primary",
      });
    } finally {
      await session.endSession();
    }
  }
}
