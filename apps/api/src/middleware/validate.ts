import type { Request, RequestHandler, Response } from "express";
import type { z } from "zod";
export function validated<S extends z.ZodType>(
  schema: S,
  source: "body" | "query",
  handler: (
    req: Request,
    res: Response,
    input: z.infer<S>,
  ) => unknown | Promise<unknown>,
  before?: (req: Request, res: Response) => Promise<unknown>,
): RequestHandler {
  return async (req, res) => {
    if (before) await before(req, res);
    const input = schema.parse(req[source]);
    await handler(req, res, input);
  };
}
