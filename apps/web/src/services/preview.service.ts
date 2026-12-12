import type { PublicLinkResponse } from "../../../../packages/contracts/src/index";
import { api, content } from "./http";
export const previewApi = {
  metadata: (token: string, signal?: AbortSignal) =>
    api<PublicLinkResponse>(`/public/links/${token}`, { signal }),
  content: (token: string, signal?: AbortSignal) =>
    content(`/public/links/${token}/content`, signal),
};
