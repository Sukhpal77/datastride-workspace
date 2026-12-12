import type {
  DocumentListResponse,
  DocumentSummary,
  OperationResponse,
  UploadResponse,
  VersionListResponse,
} from "../../../../packages/contracts/src/index";
import { api, json } from "./http";
export const documentsApi = {
  list: (query: URLSearchParams, signal?: AbortSignal) =>
    api<DocumentListResponse>("/documents?" + query, { signal }),
  details: (id: string, signal?: AbortSignal) =>
    api<DocumentSummary>("/documents/" + id, { signal }),
  versions: (id: string, before?: number, signal?: AbortSignal) =>
    api<VersionListResponse>(
      `/documents/${id}/versions${before ? `?before=${before}` : ""}`,
      { signal },
    ),
  upload: (file: File, id?: string, signal?: AbortSignal) => {
    const body = new FormData();
    body.append("file", file);
    return api<UploadResponse>("/documents" + (id ? `/${id}/versions` : ""), {
      method: "POST",
      body,
      signal,
      headers: { "Idempotency-Key": crypto.randomUUID() },
    });
  },
  operation: (id: string, signal?: AbortSignal) =>
    api<OperationResponse>("/operations/" + id, { signal }),
  trash: (id: string) =>
    api<DocumentSummary>("/documents/" + id, json("DELETE")),
  restore: (id: string) =>
    api<DocumentSummary>(`/documents/${id}/restore`, json("POST")),
  purge: (id: string) =>
    api<{ operationId: string }>(`/documents/${id}/permanent`, json("DELETE")),
};
