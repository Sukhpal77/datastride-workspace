import { validated } from "../middleware/validate.js";
import { loginSchema } from "../schemas/requests.js";
import {
  session,
  type ControllerDependencies,
  type Controllers,
} from "../types/http.js";
export function authController({ services, config }: ControllerDependencies) {
  const cookie = {
    path: "/",
    httpOnly: true,
    sameSite: "strict" as const,
    secure: new URL(config.APP_ORIGIN).protocol === "https:",
  };
  return {
    login: validated(loginSchema, "body", async (req, res, input) => {
      const result = await services.auth.login(
        input.email,
        input.password,
        typeof req.cookies.ds_session === "string"
          ? req.cookies.ds_session
          : undefined,
      );
      res
        .cookie("ds_session", result.raw, {
          ...cookie,
          maxAge: config.SESSION_TTL_SECONDS * 1000,
        })
        .json(result.response);
    }),
    logout: async (_req, res) => {
      await services.auth.logout(session(res));
      res.clearCookie("ds_session", cookie).sendStatus(204);
    },
    current: async (_req, res) => {
      res.json(await services.auth.current(session(res)));
    },
  } satisfies Controllers;
}
