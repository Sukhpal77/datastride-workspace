export type Role = "admin" | "editor" | "viewer";
export * from "./constants.js";
export * from "./schemas.js";
export interface UserSummary {
  id: string;
  name: string;
  role: Role;
}
export interface DocumentSummary {
  id: string;
  filename: string;
  state: "active" | "trashed";
  owner?: { id: string; name: string };
  type?: "pdf" | "csv" | "txt";
  size?: number;
  createdAt?: string;
  updatedAt?: string;
  deletedAt?: string;
  deletedBy?: { id: string; name: string };
  capabilities?: Record<import("./constants.js").DocumentAction, boolean>;
  purgeAfter?: string;
}
export interface VersionSummary {
  id: string;
  number: number;
  size: number;
  createdAt: string;
  uploadedBy: { id: string; name: string };
}
export interface DirectoryUser {
  _id: string;
  name: string;
  role: Role;
}
export interface GroupSummary {
  _id: string;
  name: string;
  memberIds?: string[];
}
export interface GrantSummary {
  subjectType: "user" | "group";
  subjectId: string;
  permission: "view" | "edit";
}
export interface LinkSummary {
  _id: string;
  createdAt: string;
  expiresAt: string;
}
export interface SessionResponse {
  user: UserSummary;
  csrfToken: string;
}
export interface ListResponse<T> {
  items: T[];
}
export interface DocumentListResponse extends ListResponse<DocumentSummary> {
  total: number;
  nextCursor: string | null;
}
export interface VersionListResponse extends ListResponse<VersionSummary> {
  nextBefore: number | null;
}
export interface UploadResponse {
  documentId?: string;
  versionId?: string;
  number?: number;
  operationId?: string;
}
export type OperationState =
  | "receiving"
  | "staged"
  | "finalized"
  | "committed"
  | "aborting"
  | "cleaned"
  | "pending"
  | "deleting"
  | "completed";
export interface OperationResponse {
  id: string;
  state: OperationState;
  documentId: string;
  versionId?: string;
}
export interface PublicLinkResponse {
  filename: string;
  type: import("./constants.js").FileType;
  expiresAt: string;
  serverNow: string;
  remainingMs: number;
}
export interface CreatedLinkResponse {
  id: string;
  url: string;
  expiresAt: string;
}
export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    fieldErrors?: {
      fieldErrors?: Record<string, string[]>;
      formErrors?: string[];
    };
    requestId?: string;
  };
}
