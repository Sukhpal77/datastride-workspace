import { validated } from "../middleware/validate.js";
import {
  grantSchema,
  linkCreateSchema,
  subjectTypeSchema,
} from "../schemas/requests.js";
import {
  actor,
  type ControllerDependencies,
  type Controllers,
} from "../types/http.js";
import { oid } from "../utilities/ids.js";
import { sendFile } from "../utilities/send-file.js";
export function sharingController({ services, files }: ControllerDependencies) {
  return {
    grants: async (req, res) => {
      res.json(await services.sharing.grants(actor(res), oid(req.params.id)));
    },
    grant: validated(
      grantSchema,
      "body",
      async (req, res, input) => {
        res.json(
          await services.sharing.grant(actor(res), oid(req.params.id), {
            subjectType: subjectTypeSchema.parse(req.params.subjectType),
            subjectId: oid(req.params.subjectId),
            permission: input.permission,
          }),
        );
      },
      (req, res) =>
        services.documents.require(
          actor(res),
          oid(req.params.id),
          "manageGrants",
        ),
    ),
    revokeGrant: async (req, res) => {
      await services.sharing.revokeGrant(actor(res), oid(req.params.id), {
        subjectType: subjectTypeSchema.parse(req.params.subjectType),
        subjectId: oid(req.params.subjectId),
      });
      res.sendStatus(204);
    },
    links: async (req, res) => {
      res.json(await services.sharing.links(actor(res), oid(req.params.id)));
    },
    createLink: validated(
      linkCreateSchema,
      "body",
      async (req, res, input) => {
        res
          .status(201)
          .json(
            await services.sharing.createLink(
              actor(res),
              oid(req.params.id),
              input.durationSeconds,
            ),
          );
      },
      (req, res) =>
        services.documents.require(
          actor(res),
          oid(req.params.id),
          "manageLinks",
        ),
    ),
    revokeLink: async (req, res) => {
      await services.sharing.revokeLink(
        actor(res),
        oid(req.params.id),
        oid(req.params.linkId),
      );
      res.sendStatus(204);
    },
    publicMetadata: async (req, res) => {
      res.json(await services.sharing.publicMetadata(req.params.token));
    },
    publicContent: async (req, res) => {
      await sendFile(
        res,
        files,
        await services.sharing.publicContent(req.params.token),
        true,
      );
    },
  } satisfies Controllers;
}
