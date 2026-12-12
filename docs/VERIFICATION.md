# Verification record

Execution date: 12 December 2026, updated after the approved modular refactor. Commands were run from the project root on Windows with Docker Desktop Linux containers. Unit/integration/browser tests use isolated databases/files; the separately identified Docker smoke test exercises the disposable Compose workspace.

| Check | Executed evidence |
|---|---|
| Strict TypeScript | Passed, including browser/API/contracts/tests |
| Lint/type gate | `npm run lint` passed: ESLint, hook dependency/rules checks, backend-layer boundaries, and TypeScript unused-code checks |
| Production build | `npm run build` passed; lazy preview separates the workspace and PDF code |
| Policy matrix | 488 tests passed |
| Unit/API suite | Final Vitest 5.1.2 run: 536 tests passed across 14 files (46.02 s), using isolated MongoDB 8.0.40 databases. Includes 488 policy matrix, 23 integration scenarios, and 25 additional backend/frontend units. |
| Browser flows | Final POM run: 5 passed (34.7 s) in installed Chrome with isolated MongoDB 8.0.40 databases. Covers upload/version/share/trash/restore/viewer access, admin/group/mobile, PDF revocation, local expiry, modal validation, focus trapping/restoration, and Escape. |
| Dependency audit | Full `npm audit` reports 0 vulnerabilities after upgrading development tools to Vitest 5.1.2 and mongodb-memory-server 12.0.0; production audit also reports 0 |
| Docker Compose | Initial empty database/file volumes initialized successfully; final dependency-patched, digest-pinned rebuild started with successful initializer/seed and healthy app/worker; `docker compose config --quiet` passed |
| Restart persistence | `npm run test:docker` passed: content and changed role survive app/worker restart; readiness recovers; trash/restore and purge scheduling succeed; the original demo role is restored in cleanup |

## Coverage details

API tests cover session/origin/CSRF rejection, guessed document/version/operation IDs, literal search and permission-filtered counts, role/action route coverage, exact upload-size boundaries, unsupported/spoofed/binary files, role caps, direct/group maximum grants, next-action role/membership changes, concurrent final-admin demotions, restricted tombstones, unchanged restore grants/history, server link expiry/revocation, exact seven-day cutoff, recovery leases, and concurrent group sharing/deletion without dangling grants.

Additional units cover frontend form constraints, stale search response rejection, cancellation on unmount, pending/failed upload polling outcomes, modal Escape/close controls, filename control-character rejection, origin/resource configuration, consistent error responses and sanitized logs, and prompt worker wait cancellation. React Testing Library uses jsdom; transaction tests retain real MongoDB semantics.

Concurrency is checked both at the storage service and with overlapping real multipart HTTP requests held at a publication barrier. Tests verify two distinct committed version numbers and file checksums. Recovery tests cover rename before journal-state update, incomplete receiving cleanup, lost-response cleanup safety, a lifecycle change during upload, and an injected filesystem error halfway through purge followed by successful retry.

Browser checks exercise the real built React application, API, private files, and temporary MongoDB replica set. Local expiry uses a browser-controlled clock; server expiry uses a test-only harness clock; early revocation is checked in an open anonymous PDF preview. The harness is not part of the runtime image.

## Environment issues resolved

- Sandbox network/filesystem restrictions required elevated tool execution for dependency downloads, builds, Docker, and test subprocesses.
- The first MongoDB download exceeded the initial 180-second hook timeout. The first download completed with the extended limit; subsequent complete API runs took roughly 13–24 seconds.
- Downloaded headless Chromium failed to spawn on Windows. Installed Chrome via `PLAYWRIGHT_CHANNEL=chrome` completed the tests; this option is documented in README.
- Browser tests exposed and verified fixes for sign-out accessibility and membership checkbox feedback.
- npm's install-script policy required package-level `allowScripts`; the corrected non-root multi-stage Docker image builds successfully.
- After development-tool security updates, the first memory-server binary download stalled. Those two waiting runs were stopped. Final complete tests used `TEST_MONGODB_URI` against a separate temporary replica-set container running the application's pinned MongoDB image; `db.version()` returned 8.0.40. The temporary test container is removed after verification. Default automatic binary download was not reverified on this host.

## Final refactor commands

```text
npm run lint                                      passed
npm run build                                     passed
npm test                                          536 passed / 14 files
npm run test:e2e                                  5 passed
docker compose up --build -d                      passed
docker compose config --quiet                     passed
npm run test:docker                               passed
npm audit                                        0 vulnerabilities
```

The final `npm test` and browser invocations set `TEST_MONGODB_URI` to the temporary MongoDB 8 replica set. Browser verification also set `PLAYWRIGHT_CHANNEL=chrome`. These environment-specific details are documented in README; they are not application configuration requirements.

## Practical limits of the evidence

This is not a load/penetration test, full browser/accessibility certification, seven days of elapsed wall-clock observation, or a host-power-loss durability test. Retention boundaries use an injected service clock. Failure recovery uses controlled operation interruption and fault injection; it does not simulate every possible OS/disk failure. Audit results reflect the registry at execution time and cover installed production/development npm dependencies, not an OS-image vulnerability scan.

Demo screenshots are preserved under `docs/demo/` after the final browser run. See [DEMO](DEMO.md) and [LIMITATIONS](LIMITATIONS.md). Full AI history remains a client export/shared-link submission step.
