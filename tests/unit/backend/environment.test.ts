import { it, expect } from "vitest";
import { envSchema } from "../../../apps/api/src/config/environment.js";
it("accepts explicit HTTP(S) origins and rejects paths or other protocols", () => {
  expect(
    envSchema.parse({ APP_ORIGIN: "https://workspace.example:8443" })
      .APP_ORIGIN,
  ).toBe("https://workspace.example:8443");
  for (const APP_ORIGIN of [
    "http://localhost:3000/",
    "http://localhost:3000/path",
    "file:///tmp",
    "https://user:password@example.com",
  ])
    expect(envSchema.safeParse({ APP_ORIGIN }).success).toBe(false);
});
it("rejects invalid ports and resource limits", () => {
  for (const data of [
    { PORT: 0 },
    { PORT: 70000 },
    { UPLOAD_CONCURRENCY: 0 },
    { UPLOAD_TIMEOUT_SECONDS: -1 },
  ])
    expect(envSchema.safeParse(data).success).toBe(false);
});
