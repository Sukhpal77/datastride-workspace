import type { Express } from "express";
import type { ControllerDependencies } from "../types/http.js";
export function registerHealthRoutes(
  app: Express,
  deps: ControllerDependencies,
) {
  app.get("/api/health/live", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/health/ready", async (_req, res) => {
    const ready = await deps.services.health.ready();
    res
      .status(ready ? 200 : 503)
      .json({ status: ready ? "ready" : "unavailable" });
  });
}
