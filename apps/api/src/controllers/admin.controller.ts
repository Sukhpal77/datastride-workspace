import { validated } from "../middleware/validate.js";
import {
  groupCreateSchema,
  groupUpdateSchema,
  roleUpdateSchema,
} from "../schemas/requests.js";
import {
  actor,
  type ControllerDependencies,
  type Controllers,
} from "../types/http.js";
import { oid } from "../utilities/ids.js";
export function adminController({ services }: ControllerDependencies) {
  return {
    users: async (_req, res) => {
      res.json(await services.admin.users(actor(res)));
    },
    role: validated(roleUpdateSchema, "body", async (req, res, input) => {
      res.json(
        await services.admin.role(actor(res), oid(req.params.id), input.role),
      );
    }),
    groups: async (_req, res) => {
      res.json(await services.admin.groups(actor(res)));
    },
    createGroup: validated(
      groupCreateSchema,
      "body",
      async (_req, res, input) => {
        res
          .status(201)
          .json(
            await services.admin.createGroup(
              actor(res),
              input.name,
              input.memberIds.map(oid),
            ),
          );
      },
    ),
    renameGroup: validated(
      groupUpdateSchema,
      "body",
      async (req, res, input) => {
        res.json(
          await services.admin.renameGroup(
            actor(res),
            oid(req.params.id),
            input.name,
          ),
        );
      },
    ),
    deleteGroup: async (req, res) => {
      await services.admin.deleteGroup(actor(res), oid(req.params.id));
      res.sendStatus(204);
    },
    member: async (req, res) => {
      await services.admin.member(
        actor(res),
        oid(req.params.id),
        oid(req.params.userId),
        req.method === "PUT",
      );
      res.sendStatus(204);
    },
  } satisfies Controllers;
}
