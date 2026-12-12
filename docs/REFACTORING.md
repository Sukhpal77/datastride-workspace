# Modular architecture refactor

Approved by the user after reviewing the proposed structure and plan. Product requirements, HTTP endpoints, permission rules, local storage, and the single-host deployment scope remain unchanged.

## Boundaries

```mermaid
flowchart LR
    Routes[Routes and middleware] --> Controllers[HTTP controllers]
    Controllers --> Services[Business services]
    Services --> Repositories[MongoDB repositories]
    Services --> Policies[Authorization policies]
    Services --> Storage[Private local file storage]
    Jobs[Worker scheduler] --> Services
    Pages[React pages and components] --> Hooks[Feature hooks and session state]
    Hooks --> Client[Typed API services]
    Client --> Routes
```

`bootstrap.ts` wires concrete dependencies through plain constructors. `app.ts` assembles middleware/routes and serves the frontend. Controllers translate HTTP input/output; services enforce permissions and orchestrate operations; repositories own queries and mutations. Transactions are explicit service-owned callbacks whose sessions are passed to repository methods. There is no generic repository framework, ORM, service container, or new state-management dependency.

## Backend map

| Directory | Responsibility |
|---|---|
| `config` | Validated environment, database transaction lifecycle, HTTP security headers |
| `models`, `types` | Persisted records, actor/request/controller types |
| `schemas`, `validators` | Shared Zod request schemas and file-content validation |
| `routes`, `controllers` | Route registration, authentication requirements, typed HTTP adaptation |
| `middleware`, `errors` | Sessions, CSRF/origin, role gates, multipart parsing, request IDs, rate limits, centralized errors |
| `services` | Authentication, current actor, documents/history, administration, sharing, upload, purge, recovery, health |
| `repositories` | Collection-specific operations, indexes, projections, transaction-aware writes |
| `policies`, `mappers` | Role-capped document actions and explicit document/tombstone responses |
| `storage`, `jobs`, `utilities` | Local file primitives, sequential worker scheduling, safe logging, IDs/crypto, authorized streaming |

The original `core.ts`, `Storage` class, route dependency bag, and root route modules were removed. Controllers cannot import repositories/database infrastructure under the lint rules. Services cannot invoke `collection()`. Repositories/storage cannot import Express or services. The rules supplement tests; they are not a security sandbox.

## Frontend map

- `main.tsx` mounts the application; `app/App.tsx` chooses the public preview or authenticated application.
- `state/SessionProvider.tsx` owns login/logout/current user and session invalidation. No credentials/content are stored in localStorage.
- `services` contains the HTTP client and domain API functions. It preserves server error codes/field errors, supports cancellation, and rejects stale responses from an earlier client session.
- `hooks` coordinates lists, directories, details, per-operation pending/error state, uploads, and public-preview lifetime. Request generations and abort signals prevent outdated responses from replacing newer data.
- `pages`, `layouts`, and feature `components` render data and invoke hook actions. Shared UI contains brand, feedback/loading/empty states, and a portal-based modal with focus trapping, Escape, background inertness, scroll locking, and focus restoration.
- `schemas` uses Zod and shared limits for client form checks; server validation remains authoritative.
- `styles` is split into base, login, layout, document, administration, preview, and responsive styles. PDF code remains lazy-loaded.

## Contract preservation and fixes

- Kept methods, paths, success status codes/payload shapes, cookie behavior, `id`/`_id` field choices, pagination, and document visibility rules.
- Kept authorization before document-specific body validation, so guessed private IDs still produce 404 rather than an input error that changes established behavior.
- Consolidated document/tombstone mapping while preserving the detail-only `purgeAfter` field and restricted tombstone allowlist.
- Normalized rate-limit errors to the documented JSON error envelope with a request ID. Logs use allowlisted fields and exclude bearer URL paths, passwords, file bodies, and raw exception messages.
- Corrected upload polling: exhausted polling reports that processing continues instead of announcing success.
- Replaced full-array recovery scans with database cursors and streamed filesystem directory enumeration. Worker waiting is abortable and ticks remain sequential.
- Group sharing now increments an internal optional `sharingRevision` inside its transaction. This guarantees a real write conflict with concurrent group deletion; writing an unchanged timestamp was insufficient. The field is excluded from group responses. Existing data requires no migration or reset.
- Build cleanup removes only the verified project `dist/` path, preventing deleted source modules from lingering in generated output.

## Tests and operations

Unit tests live under `tests/unit/backend` and `tests/unit/frontend`; API suites are split by domain under `tests/integration`. Temporary replica-set setup, identities, clocks, generated files, and HTTP helpers live in fixtures/support/helpers. Browser tests use page objects, a document-dialog object, automatic guest-context cleanup, and unhandled-browser-error assertions. Each browser test resets its own test-only database/files/clock before running, preventing cross-test role/time leakage.

An optional `TEST_MONGODB_URI` selects a dedicated already-running test replica set when the default binary download is unavailable. Both integration and browser harnesses create unique databases and drop only their own database on cleanup. Final verification uses this option against an isolated MongoDB 8.0.40 Docker container, the same pinned server image as the application.

The Docker smoke check is now `npm run test:docker`. It restores Charlie's original role in a `finally` block and schedules its own document for purge, rather than assuming his initial role was editor. It still restarts the local app/worker and belongs against a disposable demo workspace.

See [VERIFICATION](VERIFICATION.md) for actual results and [LIMITATIONS](LIMITATIONS.md) for retained constraints. This refactor improves organization and checks; it does not claim production multi-host support or a measured performance SLA.
