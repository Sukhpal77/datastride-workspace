import { useState } from "react";
import { Brand } from "../components/ui/Brand";
import { Feedback } from "../components/ui/Feedback";
import { useTask } from "../hooks/useTask";
import { loginSchema } from "../schemas/forms";
import { useSession } from "../state/SessionProvider";
export function LoginPage() {
  const session = useSession(),
    task = useTask(),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState("");
  return (
    <main className="login">
      <section>
        <Brand />
        <p className="eyebrow">SECURE DOCUMENT WORKSPACE</p>
        <h1>
          Your documents.
          <br />
          The right access.
        </h1>
        <p className="muted">
          A private space for your team's files, versions, and collaboration.
        </p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void task.run("login", async () => {
              const values = loginSchema.parse({ email, password });
              await session.login(values.email, values.password);
            });
          }}
        >
          <label>
            Email
            <input
              name="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              autoComplete="username"
              placeholder="alice@datastride.local"
              maxLength={254}
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              autoComplete="current-password"
              maxLength={200}
            />
          </label>
          <Feedback error={task.error || session.error} />
          <button disabled={task.pending.login}>
            {task.pending.login ? "Signing in…" : "Sign in →"}
          </button>
        </form>
        <p className="muted small">
          Demo accounts and setup instructions are in the README.
        </p>
      </section>
      <aside>
        <span className="outline-mark" aria-hidden="true">
          D
        </span>
        <h2>Share with confidence.</h2>
        <p>
          Precise permissions. Every version preserved.
          <br />
          Access that stays in your control.
        </p>
      </aside>
    </main>
  );
}
