// Tests the running local Compose deployment, including a real process restart.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
const origin = "http://localhost:3000";
async function login(name) {
  const r = await fetch(origin + "/api/auth/login", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: name + "@datastride.local",
      password: process.env.DEMO_PASSWORD || "DemoPass123!",
    }),
  });
  assert.equal(r.status, 200);
  const body = await r.json();
  return {
    cookie: r.headers.get("set-cookie").split(";")[0],
    csrf: body.csrfToken,
    user: body.user,
  };
}
async function call(who, url, method = "GET", body) {
  const headers = {
    Cookie: who.cookie,
    Origin: origin,
    "X-CSRF-Token": who.csrf,
  };
  if (body && !(body instanceof FormData))
    headers["Content-Type"] = "application/json";
  return fetch(origin + "/api" + url, {
    method,
    headers,
    body:
      body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  });
}

let alice = await login("alice");
const bob = await login("bob"),
  charlie = await login("charlie"),
  originalRole = charlie.user.role,
  nextRole = originalRole === "viewer" ? "editor" : "viewer";
let documentId;
try {
  const data = new FormData();
  data.append(
    "file",
    new Blob(["Compose persistence verified"]),
    "compose-smoke.txt",
  );
  const uploaded = await call(bob, "/documents", "POST", data);
  assert.equal(uploaded.status, 201);
  documentId = (await uploaded.json()).documentId;
  assert.equal(
    (await call(charlie, "/documents/" + documentId)).status,
    originalRole === "admin" ? 200 : 404,
  );
  assert.equal(
    (
      await call(alice, "/users/" + charlie.user.id + "/role", "PATCH", {
        role: nextRole,
      })
    ).status,
    200,
  );
  execFileSync("docker", ["compose", "restart", "app", "worker"], {
    stdio: "inherit",
  });
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      if ((await fetch(origin + "/api/health/ready")).ok) break;
    } catch {
      /* The process may still be restarting. */
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  assert.equal((await fetch(origin + "/api/health/ready")).status, 200);
  alice = await login("alice");
  assert.equal((await login("charlie")).user.role, nextRole);
  assert.equal(
    await (await call(bob, "/documents/" + documentId + "/content")).text(),
    "Compose persistence verified",
  );
  assert.equal(
    (await call(bob, "/documents/" + documentId, "DELETE")).status,
    200,
  );
  assert.equal(
    (await call(bob, "/documents/" + documentId + "/restore", "POST")).status,
    200,
  );
} finally {
  // Restore the pre-test role, including when an assertion fails.
  alice = await login("alice");
  assert.equal(
    (
      await call(alice, "/users/" + charlie.user.id + "/role", "PATCH", {
        role: originalRole,
      })
    ).status,
    200,
  );
  if (documentId) {
    const response = await call(alice, "/documents/" + documentId);
    if (response.ok) {
      const document = await response.json();
      if (document.state === "active")
        assert.equal(
          (await call(alice, "/documents/" + documentId, "DELETE")).status,
          200,
        );
      assert.equal(
        (await call(alice, "/documents/" + documentId + "/permanent", "DELETE"))
          .status,
        202,
      );
    }
  }
}
console.log(
  "PASS: Compose login, upload, isolation, restart readiness, file/role persistence, trash/restore, cleanup scheduling",
);
