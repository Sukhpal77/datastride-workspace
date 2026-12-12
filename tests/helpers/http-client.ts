import type { Express } from "express";
import request from "supertest";
export interface Login {
  cookie: string;
  csrf: string;
  id: string;
}
export function protectedRequest(
  app: Express,
  who: Login,
  method: "post" | "put" | "patch" | "delete",
  url: string,
) {
  const agent = request(app);
  return agent[method]("/api" + url)
    .set("Cookie", who.cookie)
    .set("Origin", "http://localhost:3000")
    .set("X-CSRF-Token", who.csrf);
}
export function authenticatedGet(app: Express, who: Login, url: string) {
  return request(app)
    .get("/api" + url)
    .set("Cookie", who.cookie);
}
