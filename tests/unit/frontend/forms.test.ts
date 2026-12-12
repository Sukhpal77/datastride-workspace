// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import {
  validateFile,
  loginSchema,
  groupNameSchema,
} from "../../../apps/web/src/schemas/forms";
import { MAX_FILE } from "../../../packages/contracts/src/index";
describe("client validation mirrors product constraints", () => {
  it.each(["pdf", "csv", "txt"])("accepts a nonempty %s upload", (type) => {
    const file = new File(["hello"], "sample." + type);
    expect(validateFile(file)).toBe(file);
  });
  it("accepts the inclusive byte boundary and rejects oversized data", () => {
    expect(() =>
      validateFile(new File([new Uint8Array(MAX_FILE)], "max.txt")),
    ).not.toThrow();
    expect(() =>
      validateFile(new File([new Uint8Array(MAX_FILE + 1)], "big.txt")),
    ).toThrow();
  });
  it("rejects missing, empty, unsupported and changed-type versions", () => {
    expect(() => validateFile(undefined)).toThrow("Choose a file");
    expect(() => validateFile(new File([], "empty.txt"))).toThrow();
    expect(() => validateFile(new File(["x"], "bad.html"))).toThrow();
    expect(() => validateFile(new File(["x"], "other.csv"), "txt")).toThrow(
      "original file type",
    );
  });
  it("validates login and group forms", () => {
    expect(
      loginSchema.safeParse({ email: "wrong", password: "" }).success,
    ).toBe(false);
    expect(groupNameSchema.safeParse("   ").success).toBe(false);
    expect(groupNameSchema.parse(" Team ")).toBe("Team");
  });
});
