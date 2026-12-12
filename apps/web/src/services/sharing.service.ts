import type {
  CreatedLinkResponse,
  GrantSummary,
  LinkSummary,
  ListResponse,
} from "../../../../packages/contracts/src/index";
import { api, json } from "./http";
export const sharingApi = {
  grants: (id: string, signal?: AbortSignal) =>
    api<ListResponse<GrantSummary>>(`/documents/${id}/grants`, { signal }),
  grant: (id: string, subject: string, permission: "view" | "edit") => {
    const [type, user] = subject.split(":");
    return api<GrantSummary>(
      `/documents/${id}/grants/${type}/${user}`,
      json("PUT", { permission }),
    );
  },
  revokeGrant: (id: string, grant: GrantSummary) =>
    api<void>(
      `/documents/${id}/grants/${grant.subjectType}/${grant.subjectId}`,
      json("DELETE"),
    ),
  links: (id: string, signal?: AbortSignal) =>
    api<ListResponse<LinkSummary>>(`/documents/${id}/links`, { signal }),
  createLink: (id: string, durationSeconds: number) =>
    api<CreatedLinkResponse>(
      `/documents/${id}/links`,
      json("POST", { durationSeconds }),
    ),
  revokeLink: (id: string, linkId: string) =>
    api<void>(`/documents/${id}/links/${linkId}`, json("DELETE")),
};
