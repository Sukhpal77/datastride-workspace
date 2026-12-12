import { fail } from "../errors/app-error.js";
import { validated } from "../middleware/validate.js";
import {
  documentQuerySchema,
  versionQuerySchema,
} from "../schemas/requests.js";
import {
  actor,
  type ControllerDependencies,
  type Controllers,
} from "../types/http.js";
import { oid } from "../utilities/ids.js";
import { sendFile } from "../utilities/send-file.js";
export function documentController({
  services,
  files,
}: ControllerDependencies) {
  return {
    list: validated(documentQuerySchema, "query", async (_req, res, input) => {
      res.json(await services.documents.list(actor(res), input));
    }),
    details: async (req, res) => {
      res.json(
        await services.documents.details(actor(res), oid(req.params.id)),
      );
    },
    content: async (req, res) => {
      await sendFile(
        res,
        files,
        await services.documents.content(actor(res), oid(req.params.id)),
      );
    },
    versions: validated(
      versionQuerySchema,
      "query",
      async (req, res, input) => {
        res.json(
          await services.documents.versions(
            actor(res),
            oid(req.params.id),
            input,
          ),
        );
      },
      (req, res) =>
        services.documents.require(
          actor(res),
          oid(req.params.id),
          "readHistory",
        ),
    ),
    versionContent: async (req, res) => {
      await sendFile(
        res,
        files,
        await services.documents.content(
          actor(res),
          oid(req.params.id),
          oid(req.params.versionId),
        ),
      );
    },
    trash: async (req, res) => {
      res.json(await services.documents.trash(actor(res), oid(req.params.id)));
    },
    restore: async (req, res) => {
      res.json(
        await services.documents.restore(actor(res), oid(req.params.id)),
      );
    },
    purge: async (req, res) => {
      const operationId = await services.purge.start(
        oid(req.params.id),
        actor(res),
      );
      if (!operationId) fail(409, "DOCUMENT_CHANGED", "Document changed");
      res.status(202).json({ operationId });
    },
    operation: async (req, res) => {
      res.json(
        await services.documents.operation(actor(res), oid(req.params.id)),
      );
    },
  } satisfies Controllers;
}
