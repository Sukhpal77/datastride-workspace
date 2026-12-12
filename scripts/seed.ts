import argon2 from "argon2";
import { MongoClient, ObjectId } from "mongodb";
import { Database } from "../apps/api/src/config/database.js";
import { config } from "../apps/api/src/config/environment.js";
import { ensureIndexes } from "../apps/api/src/repositories/indexes.js";
import { UserRepository } from "../apps/api/src/repositories/user.repository.js";
import type { Role } from "../packages/contracts/src/index.js";
export async function seed(
  db: Database,
  password = process.env.DEMO_PASSWORD || "DemoPass123!",
) {
  await ensureIndexes(db);
  const users = new UserRepository(db.db);
  for (const [name, role] of [
    ["Alice", "admin"],
    ["Bob", "editor"],
    ["Charlie", "editor"],
    ["David", "viewer"],
  ] as [string, Role][]) {
    const emailNormalized = name.toLowerCase() + "@datastride.local";
    if (!(await users.byEmail(emailNormalized)))
      await users.insertSeed({
        _id: new ObjectId(),
        name,
        emailNormalized,
        role,
        passwordHash: await argon2.hash(password),
        createdAt: db.now(),
        updatedAt: db.now(),
      });
  }
}
if (
  process.argv[1]?.endsWith("seed.ts") ||
  process.argv[1]?.endsWith("seed.js")
) {
  const cfg = config(),
    client = await new MongoClient(cfg.MONGODB_URI).connect();
  try {
    await seed(new Database(client, client.db(), cfg));
    console.log("Demo accounts ready");
  } finally {
    await client.close();
  }
}
