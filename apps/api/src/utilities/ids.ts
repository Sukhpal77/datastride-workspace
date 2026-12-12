import { ObjectId } from "mongodb";
import { fail } from "../errors/app-error.js";
export function oid(value: unknown): ObjectId {
  if (typeof value !== "string" || !/^[a-f\d]{24}$/i.test(value))
    fail(400, "INVALID_ID", "Invalid identifier");
  return new ObjectId(value as string);
}
export const same = (a: ObjectId, b: ObjectId) => a.equals(b);
