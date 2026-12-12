import type {
  DirectoryUser,
  GroupSummary,
  ListResponse,
  Role,
} from "../../../../packages/contracts/src/index";
import { api, json } from "./http";
export const adminApi = {
  users: (signal?: AbortSignal) =>
    api<ListResponse<DirectoryUser>>("/users", { signal }),
  groups: (signal?: AbortSignal) =>
    api<ListResponse<GroupSummary>>("/groups", { signal }),
  role: (id: string, role: Role) =>
    api(`/users/${id}/role`, json("PATCH", { role })),
  createGroup: (name: string) =>
    api("/groups", json("POST", { name, memberIds: [] })),
  renameGroup: (id: string, name: string) =>
    api(`/groups/${id}`, json("PATCH", { name })),
  deleteGroup: (id: string) => api(`/groups/${id}`, json("DELETE")),
  membership: (id: string, user: string, include: boolean) =>
    api(`/groups/${id}/members/${user}`, json(include ? "PUT" : "DELETE")),
};
