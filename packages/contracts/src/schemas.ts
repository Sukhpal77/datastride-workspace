import { z } from "zod";
import { FILE_TYPES, LINK_DURATIONS, ROLES } from "./constants.js";
export const idSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Invalid identifier");
export const loginSchema = z
  .object({ email: z.email().max(254), password: z.string().min(1).max(200) })
  .strict();
export const groupNameSchema = z.string().trim().min(1).max(100);
export const groupCreateSchema = z
  .object({
    name: groupNameSchema,
    memberIds: z.array(idSchema).max(1000).default([]),
  })
  .strict();
export const groupUpdateSchema = z.object({ name: groupNameSchema }).strict();
export const roleUpdateSchema = z.object({ role: z.enum(ROLES) }).strict();
export const grantSchema = z
  .object({ permission: z.enum(["view", "edit"]) })
  .strict();
export const subjectTypeSchema = z.enum(["user", "group"]);
export const linkCreateSchema = z
  .object({ durationSeconds: z.union(LINK_DURATIONS.map((n) => z.literal(n))) })
  .strict();
export const documentQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(20),
    cursor: idSchema.optional(),
    q: z.string().max(200).optional(),
    type: z.enum(FILE_TYPES).optional(),
    status: z.enum(["active", "trash", "all"]).default("all"),
  })
  .strict();
export const versionQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(20),
    before: z.coerce.number().int().positive().optional(),
  })
  .strict();
export type DocumentQuery = z.infer<typeof documentQuerySchema>;
export type VersionQuery = z.infer<typeof versionQuerySchema>;
