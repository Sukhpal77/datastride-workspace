export const MAX_FILE = 5 * 1024 * 1024;
export const FILE_TYPES = ["pdf", "csv", "txt"] as const;
export const ROLES = ["admin", "editor", "viewer"] as const;
export const LINK_DURATIONS = [900, 3600, 86400] as const;
export const DOCUMENT_ACTIONS = [
  "readMetadata",
  "readContent",
  "readHistory",
  "addVersion",
  "manageGrants",
  "manageLinks",
  "trash",
  "restore",
  "purge",
] as const;
export type FileType = (typeof FILE_TYPES)[number];
export type Permission = "view" | "edit";
export type DocumentAction = (typeof DOCUMENT_ACTIONS)[number];
