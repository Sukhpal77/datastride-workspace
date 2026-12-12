import { z } from "zod";
import { FILE_TYPES, MAX_FILE } from "../constants/workspace";
export {
  grantSchema,
  groupNameSchema,
  linkCreateSchema,
  loginSchema,
} from "../../../../packages/contracts/src/index";
export const fileSchema = z
  .object({
    name: z.string().min(1),
    size: z
      .number()
      .positive("The file must not be empty")
      .max(MAX_FILE, "Maximum file size is 5 MiB"),
  })
  .refine(
    (file) =>
      FILE_TYPES.includes(
        file.name
          .split(".")
          .at(-1)
          ?.toLowerCase() as (typeof FILE_TYPES)[number],
      ),
    "Only PDF, CSV and TXT files are supported",
  );
export function validateFile(file: File | undefined, expectedType?: string) {
  if (!file) throw new Error("Choose a file");
  fileSchema.parse(file);
  if (
    expectedType &&
    file.name.split(".").at(-1)?.toLowerCase() !== expectedType
  )
    throw new Error("New versions must keep the original file type");
  return file;
}
