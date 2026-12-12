import argon2 from "argon2";
import { ObjectId } from "mongodb";
import type { Database } from "../config/database.js";
import { fail } from "../errors/app-error.js";
import type { Session } from "../models/index.js";
import type { Repositories } from "../repositories/index.js";
import { hash, token } from "../utilities/crypto.js";
import type { ActorService } from "./actor.service.js";
const dummyHash = argon2.hash("invalid-account-password");
export class AuthService {
  constructor(
    private db: Database,
    private repositories: Repositories,
    private actors: ActorService,
  ) {}
  async login(email: string, password: string, oldToken?: string) {
    const user = await this.repositories.users.byEmail(email.toLowerCase());
    const valid = await argon2.verify(
      user?.passwordHash ?? (await dummyHash),
      password,
    );
    if (!user || !valid)
      return fail(401, "INVALID_LOGIN", "Invalid email or password");
    if (oldToken)
      await this.repositories.sessions.deleteByToken(hash(oldToken));
    const raw = token(),
      session: Session = {
        _id: new ObjectId(),
        userId: user._id,
        tokenHash: hash(raw),
        csrfToken: token(),
        createdAt: this.db.now(),
        expiresAt: new Date(
          +this.db.now() + this.db.cfg.SESSION_TTL_SECONDS * 1000,
        ),
      };
    await this.repositories.sessions.insert(session);
    return {
      raw,
      session,
      response: {
        user: { id: user._id.toHexString(), name: user.name, role: user.role },
        csrfToken: session.csrfToken,
      },
    };
  }
  async authenticate(raw: unknown) {
    const session =
      typeof raw === "string"
        ? await this.repositories.sessions.valid(hash(raw), this.db.now())
        : null;
    if (!session) return fail(401, "UNAUTHENTICATED", "Please sign in");
    return { session, actor: await this.actors.load(session.userId) };
  }
  logout(session: Session) {
    return this.repositories.sessions.delete(session._id);
  }
  async current(session: Session) {
    const user = await this.repositories.users.byId(session.userId);
    if (!user) return fail(401, "UNAUTHENTICATED", "Please sign in");
    return {
      user: { id: user._id.toHexString(), name: user.name, role: user.role },
      csrfToken: session.csrfToken,
    };
  }
}
