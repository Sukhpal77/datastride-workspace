import { z } from "zod";
export const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  APP_ORIGIN: z
    .url()
    .refine((value) => {
      const url = new URL(value);
      return ["http:", "https:"].includes(url.protocol) && url.origin === value;
    }, "APP_ORIGIN must be an HTTP(S) origin without a path")
    .default("http://localhost:3000"),
  MONGODB_URI: z
    .string()
    .default("mongodb://localhost:27017/datastride?replicaSet=rs0"),
  STORAGE_ROOT: z.string().default("./data/files"),
  SESSION_TTL_SECONDS: z.coerce.number().positive().default(28800),
  PURGE_INTERVAL_SECONDS: z.coerce.number().positive().default(60),
  UPLOAD_TIMEOUT_SECONDS: z.coerce.number().positive().default(120),
  UPLOAD_CONCURRENCY: z.coerce.number().int().positive().default(4),
});
export type Config = z.infer<typeof envSchema>;
export const config = () => envSchema.parse(process.env);
