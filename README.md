# Datastride Secure Document Workspace

React + Express + TypeScript, MongoDB replica set, private local file storage, and a cleanup/recovery worker. Built from the approved [PRD](docs/PRD.md), [HLD](docs/HLD.md), and [LLD](docs/LLD.md).

## Run with Docker

Requirements: Docker Desktop/Engine with Compose, Linux containers, available localhost port 3000, and internet access for the first image/dependency downloads.

From this directory:

```sh
docker compose up --build -d
docker compose ps
```

Open **http://localhost:3000**. The first build can take several minutes. Compose initializes a single-node MongoDB replica set, seeds four users, and starts the application and worker. The app's readiness health check requires recent successful worker progress as well as database/storage access.

| Account | Email | Password | Initial role |
|---|---|---|---|
| Alice | alice@datastride.local | c | Admin |
| Bob | bob@datastride.local | DemoPass123! | Editor |
| Charlie | charlie@datastride.local | DemoPass123! | Editor |
| David | david@datastride.local | DemoPass123! | Viewer |

These are intentionally public **local demo credentials**. The application binds the published port to loopback; MongoDB is not published. This Compose configuration is for the assessment, not a hardened production deployment. The seed inserts missing accounts and does not reset existing passwords or role changes. An optional `DEMO_PASSWORD` environment value changes passwords only when accounts are first created.

```sh
docker compose logs --tail 100 app worker seed
docker compose restart app worker
docker compose down
```

Stopping the stack preserves the `mongo-data` and `files` named volumes. Removing those volumes destroys all demo data. Do not remove one independently: metadata and file storage are a coordinated dataset.

Use `localhost`, not `127.0.0.1`, in the browser with the default settings: origin validation deliberately requires an exact match. To change the exposed origin, set `APP_ORIGIN` and the Compose port mapping together. `.env.example` documents settings; it contains no deployment secrets. `docker compose` loads a local `.env` automatically if present.

## Features

- Secure login/logout with Argon2id password hashes, opaque hashed session tokens, and CSRF/origin checks.
- Private PDF, CSV, and UTF-8 TXT uploads up to **5 MiB**, filename search, type filtering, pagination, downloads, and immutable version history.
- Central server policy caps individual/group grants by current role. Current roles/group memberships are loaded on each request.
- Owner/admin trash, restore, permanent deletion, seven-day retention, and restricted shared-recipient tombstones.
- Anonymous temporary previews with 15-minute, 1-hour, or 24-hour lifetimes, active-link listing, and early revocation.
- Admin role and group management, including protection against concurrent final-admin demotions.
- Transactional version allocation and a durable filesystem-operation journal for recovery and retryable cleanup.

The public preview uses application-controlled PDF canvases or escaped text/CSV. Content clears at expiry; early revocation is checked every five seconds and on focus/reconnect. Preview permissions cannot prevent a recipient saving received bytes or screenshots.

## Local development

Requirements: Node.js 24, npm, and an available MongoDB replica set. A standalone MongoDB instance cannot run the required transactions. No cloud account is required.

```sh
npm ci
npm run seed
npm run dev
```

Configuration is read from environment variables. For a local environment file, Node 24 supports `--env-file`; the npm scripts do not implicitly load `.env`:

```sh
node --env-file=.env --import tsx scripts/seed.ts
node --env-file=.env --import tsx apps/api/src/server.ts
node --env-file=.env --import tsx apps/api/src/worker.ts
```

Set `MONGODB_URI` to a replica-set URI and `STORAGE_ROOT` to a writable private directory. Run the worker alongside the API; otherwise retention/recovery and readiness will not be healthy.

For frontend hot reload, use `APP_ORIGIN=http://localhost:5173` for the API, start it on port 3000, then run `npm run dev:web` in another terminal and open http://localhost:5173. Vite proxies `/api` to the backend. For a production-style local run:

```sh
npm run build
npm start
# In another terminal, using the same configuration:
npm run worker
```

## Tests and checks

```sh
npm test
npm run typecheck
npm run lint
npm run build
```

`npm test` runs backend/frontend unit tests and API integration tests with a temporary **real MongoDB replica set** and private temporary files. Its first run downloads MongoDB 8.0.17 into `.cache/mongodb` and can be slow, particularly on Windows. No existing database is modified. Tests include guessed IDs, grant aggregation, live role/group changes, trash, links, simultaneous publication, idempotency, retention boundaries, interrupted operations, stale frontend requests, form validation, and upload polling outcomes.

`npm run test:unit` and `npm run test:integration` run the corresponding subsets. `npm run lint` runs ESLint, React hook checks, backend layer-boundary rules, and strict unused-code/type checks. `npm run build` type-checks, cleans only the generated `dist/` directory, compiles the server/contracts, and builds the browser assets.

If the first MongoDB binary download is unavailable or slow, set `TEST_MONGODB_URI` to a dedicated running replica set before `npm test` or the browser tests. For example, in PowerShell: `$env:TEST_MONGODB_URI='mongodb://127.0.0.1:27019/?directConnection=true'`. Each suite creates a unique `datastride_test_*` or `datastride_e2e_*` database and drops only that database during cleanup. The account needs permission to create/drop those test databases. This option does not use the application database or change production configuration. Final verification used a temporary MongoDB 8.0.40 Docker replica set through this option.

Browser tests need the production frontend build and Chromium:

```sh
npx playwright install chromium
npm run build
npm run test:e2e
```

The browser runner starts a test-only server on localhost:3100 with its own temporary replica set/files and controlled clock. Its reset/clock endpoints are never registered in the application or copied into the runtime image. Page objects live under `tests/e2e/pages`, reusable dialog objects under `tests/e2e/components`, and browser fixtures under `tests/e2e/fixtures`. Each test resets test data and time independently. Screenshots go to `test-results/`; failed runs retain traces. If setting `PLAYWRIGHT_BROWSERS_PATH` for installation, set the same value when running tests.

If Windows cannot launch downloaded headless Chromium, use installed Chrome by setting `PLAYWRIGHT_CHANNEL=chrome` before `npm run test:e2e` (PowerShell: `$env:PLAYWRIGHT_CHANNEL='chrome'`). This is how browser verification was completed in the assessment environment.

With the Compose app already running, `npm run test:docker` exercises login, upload, isolation, role/file persistence across an app/worker restart, and trash/restore/purge scheduling. It uses the demo accounts, restores Charlie's original role even after an assertion failure, and schedules its own test document for deletion. Run it against a disposable demo workspace.

See [verification](docs/VERIFICATION.md) for actual executed results, rather than treating this command list as proof of passing checks.

## Authorization and assumptions

The full permission matrix and assumptions are in [PRD §5–6](docs/PRD.md). Key choices:

- Shared edit allows uploading versions; only owner/admin can share, trash, restore, or permanently delete.
- Editor owners may grant view only; admins may grant edit to editors. Group edit grants are capped to view for viewer members.
- Viewer owners keep visibility after demotion but cannot mutate anything in the workspace.
- Shared recipients see only a trash tombstone; current membership applies, so group removal can remove that visibility.
- Deletion preserves grants/versions and revokes public links permanently; restore does not reactivate links.
- Link creators have no enduring privilege after demotion: current owner/admin rights apply.
- Duplicate filenames are allowed; new versions keep the original document type; latest means last committed publication.
- Seven days means seven elapsed 24-hour periods in UTC. Expired trash is inaccessible immediately, even if physical cleanup is delayed.
- Actions started after an acknowledged permission change use the new permissions. Previously delivered bytes cannot be retracted.

## API and source map

All API routes use `/api`. See [LLD §5](docs/LLD.md) for endpoints/contracts. Mutations require a session cookie, matching `Origin`, and `X-CSRF-Token` returned by login or `/auth/me`. Uploads use multipart field `file` and optionally `Idempotency-Key` (8–100 letters/digits/underscore/hyphen). Reusing a completed key with another file is rejected; tracked results are retained for 24 hours.

```text
apps/api/src/       Routes/controllers, services, repositories, policies,
                    models/schemas, middleware, storage, jobs, configuration
apps/web/src/       Pages/layouts, feature and UI components, hooks,
                    session state, typed services, schemas, utilities, styles
packages/contracts Shared DTOs, request schemas, actions, roles, and file limits
scripts/seed.ts     Idempotent demo initialization
tests/unit/        Backend policies/utilities and frontend hooks/forms/components
tests/integration/ Domain API suites against MongoDB transactions
tests/e2e/         Page-object browser tests and fixtures
tests/runtime/     Docker restart/persistence smoke check
tests/support/     Test database and browser-server lifecycle
docs/              Requirements, design, refactoring notes, evidence, limitations
```

Health endpoints: `/api/health/live` checks the process; `/api/health/ready` checks MongoDB, file access, and recent worker progress. Files never have a public static path. API errors have `{error:{code,message,fieldErrors?,requestId}}`; logs exclude raw passwords, session/link tokens, file bodies, and URL token paths.

## Submission documentation

- [Architecture](docs/ARCHITECTURE.md): request flow, data, authorization, lifecycle, failure behavior, AWS, and multiple copies.
- [Threat model](docs/THREAT_MODEL.md), [decisions](docs/DECISIONS.md), [known limitations](docs/LIMITATIONS.md), and [verification](docs/VERIFICATION.md).
- [Demo screenshots](docs/DEMO.md) cover the workspace, trash, expiry, viewer restrictions, mobile admin controls, and PDF preview.
- [Refactoring notes](docs/REFACTORING.md) explain layer boundaries, compatibility decisions, and the revised test structure.
- The complete AI history must be exported/shared from the chat client. This repository's decision notes are not a fabricated substitute for the full conversation.

No cloud deployment, optional audit dashboard, CSV inspection service, or object-storage service is included. 

