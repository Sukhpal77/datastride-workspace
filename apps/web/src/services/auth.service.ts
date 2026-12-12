import type { SessionResponse } from "../../../../packages/contracts/src/index";
import { api, json } from "./http";
export const authApi = {
  current: () => api<SessionResponse>("/auth/me"),
  login: (email: string, password: string) =>
    api<SessionResponse>("/auth/login", json("POST", { email, password })),
  logout: () => api<void>("/auth/logout", json("POST")),
};
