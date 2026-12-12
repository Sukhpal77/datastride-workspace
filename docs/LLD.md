# Low-Level Design — Secure Document Workspace

Status: **Approved for implementation on 12 December 2026; verification tracked separately.**  
Prepared: 12 December 2026  
References: [PRD](PRD.md), [HLD](HLD.md).

## 1. Implemented repository structure

The user approved the modular refactor after reviewing its structure and plan. Product rules and API contracts are preserved. See [REFACTORING](REFACTORING.md) for the detailed boundaries and corrections.

```text
datastride-workspace/
  apps/api/src/
    app.ts, bootstrap.ts, server.ts, worker.ts
    config/, constants/, models/, schemas/, types/
    routes/, controllers/, services/, repositories/
    policies/, middleware/, validators/, errors/
    storage/, jobs/, mappers/, utilities/
  apps/web/src/
    main.tsx, app/, pages/, layouts/
    components/ui/, components/documents/, components/sharing/
    components/admin/, components/preview/
    hooks/, services/, state/, schemas/, types/, constants/
    utilities/, styles/
  packages/contracts/src/       # DTOs, shared Zod schemas, constants
  tests/
    unit/backend/, unit/frontend/
    integration/               # Domain API suites
    e2e/specs/, e2e/pages/, e2e/components/, e2e/fixtures/
    fixtures/, helpers/, support/, runtime/
  scripts/                     # Seed and safe generated-build cleanup
  docs/                        # Requirements, design, evidence, limitations
  Dockerfile, compose.yaml, .env.example
  eslint.config.js, vitest.config.ts, playwright.config.ts
  package.json, package-lock.json, README.md
```

Dependencies are pinned by the npm lockfile; the applications share one package for a simple local setup. Zod, Vitest/Supertest, React Testing Library, and Playwright provide validation and verification. ESLint checks hooks and backend layer boundaries. No framework, database migration, or global state library was introduced.

## 2. Data conventions

- IDs are MongoDB ObjectIds, serialized as strings; validate shape before lookup.
- Timestamps are UTC BSON Dates, returned as ISO 8601 strings.
- Roles: `admin | editor | viewer`; permission: `view | edit`; file type: `pdf | csv | txt`.
- Document lifecycle: `active | trashed | purging`; pending initial uploads are not visible documents.
- Files have random generated keys; user filenames never become paths. Derive paths under a configured storage root and verify containment.
- Passwords use a maintained password-hashing implementation (proposed Argon2id); sessions and public tokens use cryptographically random 256-bit values and SHA-256 hashes for lookup.

## 3. Collections and indexes

### users

Fields: `_id`, `name`, `emailNormalized`, `passwordHash`, `role`, `createdAt`, `updatedAt`.

Indexes: unique `emailNormalized`. Roles are mutable; email/name editing is out of scope. Seed uses insert-if-absent, never unconditional overwrite.

### sessions

Fields: `_id`, `tokenHash`, `userId`, `csrfToken`, `createdAt`, `expiresAt`. The synchronizer CSRF value is session-bound and returned to authenticated same-origin clients; the actual session bearer token is stored only as a hash.

Indexes: unique `tokenHash`; TTL `expiresAt`; `userId`. Proposed session lifetime: eight hours absolute. Each request checks expiry explicitly because TTL deletion is asynchronous. Login rotates the session; logout removes it. CSRF token is supplied to the frontend through a same-origin response and bound to the session.

### groups

Fields: `_id`, `name`, `nameNormalized`, `memberIds[]`, `createdAt`, `updatedAt`, and optional internal `sharingRevision`. Group grants increment this revision transactionally so concurrent deletion cannot leave dangling grants. It is excluded from API responses and requires no backfill.

Indexes: unique `nameNormalized`; multikey `memberIds`. Validate existing users and deduplicate members. Flat groups only, no nesting. Group deletion transactionally removes its document grants before deleting the group; this prevents dangling grants from resurfacing. Use atomic membership add/remove operations.

### documents

Fields: `_id`, `filename`, `normalizedFilename`, `ownerId`, `type`, `latestVersionId`, `versionCounter`, `currentSize`, `grants[]`, `state`, `lifecycleRevision`, `deletedAt?`, `deletedBy?`, `purgeAfter?`, `createdAt`, `updatedAt`.

Grant shape: `{ subjectType: 'user'|'group', subjectId, permission: 'view'|'edit' }`.

Indexes: `{ownerId, state, _id}`; compound multikey grant subject fields queried with `$elemMatch`; `{state, purgeAfter}`; `{state, type, _id}`. Add indexes based on query plans, not an assumption that all combined filters will use one index. Do not create a TTL index on documents.

Invariants: one grant per subject; latest version belongs to this document; counter never decreases; active documents have no deletion fields; trash has a retention deadline; purging cannot restore. Grant replacement/removal uses one atomic update pipeline or a transaction, never an unsafe read/modify/save array replacement.

### versions

Fields: `_id`, `documentId`, `number`, `storageKey`, `originalFilename`, `type`, `size`, `sha256`, `uploadedBy`, `createdAt`.

Indexes: unique `{documentId, number}`; unique `storageKey`; `{documentId, createdAt}`. Versions are immutable after publication. Display name for the document remains the initial sanitized filename; version filenames are recorded separately.

### shareLinks

Fields: `_id`, `documentId`, `tokenHash`, `createdBy`, `createdAt`, `expiresAt`, `revokedAt?`.

Indexes: unique `tokenHash`; `{documentId, revokedAt, expiresAt}`. Expiry is checked at request time, not dependent on TTL. Expired records may be removed later by cleanup. Full tokens are returned only on creation and never stored/logged.

### fileOperations

Fields: `_id`, `kind: initialUpload|versionUpload|purge`, `documentId`, `versionId?`, `actorId`, `idempotencyKey?`, `payloadFingerprint?`, `metadata`, `stagingKey?`, `finalKey?`, `state`, `leaseOwner?`, `leaseUntil?`, `fence`, `attempts`, `nextAttemptAt?`, `lastErrorCode?`, `createdAt`, `updatedAt`.

States: upload `receiving -> staged -> finalized -> committed`, or `aborting -> cleaned`; purge `pending -> deleting -> completed`. Persist expected filename/type/size/checksum once known. Do not place full file bodies in the journal.

Indexes: partial unique `{actorId, documentId, kind, idempotencyKey}` where a key exists; `{state, nextAttemptAt, leaseUntil}`. Completed operation records may expire only after their required recovery/idempotency window (proposed 24 hours). Never TTL-delete incomplete operations.

### systemGuards

Fields: `_id: 'adminRoles'`, `revision`. Seed creates it. Every role-change transaction writes this same guard before checking the admin count and changing a role. This serializes concurrent demotions and prevents two admins from each seeing the other as the remaining admin. A simple count outside a transaction is insufficient.

## 4. Policy interfaces and visibility

Conceptual interfaces (implementation naming may differ):

```text
loadActor(session) -> { userId, currentRole, currentGroupIds }
visibleDocumentFilter(actor, listOptions) -> MongoDB predicate
requireDocumentAction(actor, document, action) -> allow or domain error
effectiveGrant(actor, document) -> none | view | edit
toDocumentDTO(actor, document) -> full metadata or restricted tombstone
validatePublicLink(rawToken, now) -> link + active document or public error
```

Actions: `readMetadata`, `readContent`, `readHistory`, `addVersion`, `manageGrants`, `manageLinks`, `trash`, `restore`, `purge`. Document creation and admin operations use role policies without an existing document.

Visibility query for a non-admin is owner OR direct grant OR a grant to one of the current group IDs. Use `$elemMatch` so subject type and ID refer to the same grant. Viewer role caps edit to view. Lookup versions with both `documentId` and `versionId`, after authorizing the parent; never trust a version ID alone.

Tombstone DTO: `{id, filename, state: 'trashed', deletedAt, deletedBy: {id, name}}`. It omits size, content URLs, versions, owner details, grants, and link state. Mutation actions are absent. Expired/purging entries are not listed. Owner/admin trash DTO includes allowed capabilities and metadata before retention expires.

Authenticated response capabilities derive from the same policy functions. Every collection query producing counts applies identical permission/state filters. API authorization remains authoritative if capabilities become stale in the browser.

## 5. API contract

Base path `/api`; JSON except multipart uploads and content streams. IDs and query/body fields use strict schemas; reject unknown mutation fields. No database operators are accepted from clients.

| Method and route | Input/output | Authorization |
|---|---|---|
| POST `/auth/login` | `{email,password}` -> user, CSRF token, cookie | Public, rate limited, origin checked |
| POST `/auth/logout` | Empty -> 204 | Session + CSRF |
| GET `/auth/me` | Current user + CSRF token | Session |
| GET `/documents` | `q?,type?,status=active|trash|all,cursor?,limit?` -> items, total, nextCursor | Session; scoped predicate |
| POST `/documents` | Multipart `file`; optional idempotency header -> document | Admin/editor |
| GET `/documents/:id` | Full DTO or tombstone | Visibility policy |
| GET `/documents/:id/content` | Current file stream | Content policy |
| GET `/documents/:id/versions` | Paginated version DTOs | History policy |
| POST `/documents/:id/versions` | Multipart `file`; optional idempotency header -> version | Admin, editor owner, or editor + edit |
| GET `/documents/:id/versions/:versionId/content` | Historical file stream | Parent content policy |
| DELETE `/documents/:id` | Empty -> trashed DTO | Admin/editor owner |
| POST `/documents/:id/restore` | Empty -> document | Admin/editor owner, before expiry |
| DELETE `/documents/:id/permanent` | Empty -> 202 job acknowledgment | Admin/editor owner; trash only |
| GET `/documents/:id/grants` | Grant subjects/levels | Owner with mutation role/admin |
| PUT `/documents/:id/grants/:subjectType/:subjectId` | `{permission}` -> grant | Active document; owner/editor view only, admin view/edit |
| DELETE `/documents/:id/grants/:subjectType/:subjectId` | Empty -> 204 | Active document; owner/editor or admin |
| GET `/documents/:id/links` | Active link metadata, never tokens | Active document; owner/editor or admin |
| POST `/documents/:id/links` | `{durationSeconds:900|3600|86400}` -> URL + metadata | Active document; owner/editor or admin |
| DELETE `/documents/:id/links/:linkId` | Empty -> 204 | Owner/editor or admin; verify document/link pairing |
| GET `/public/links/:token` | Minimal preview metadata, serverNow, expiresAt, remainingMs | Valid unrevoked/unexpired link |
| GET `/public/links/:token/content` | Current preview bytes | Revalidate link and document |
| GET `/users` | Minimal `{id,name,role}` directory | Admin/editor sharing UI; no email/password fields |
| PATCH `/users/:id/role` | `{role}` -> user summary | Admin; transactional final-admin safeguard |
| GET `/groups` | Admin: groups/members; editor: id/name directory | Admin/editor |
| POST `/groups` | `{name,memberIds}` -> group | Admin |
| PATCH `/groups/:id` | `{name}` -> group | Admin |
| DELETE `/groups/:id` | Empty -> 204 | Admin |
| PUT `/groups/:id/members/:userId` | Empty -> 204 | Admin |
| DELETE `/groups/:id/members/:userId` | Empty -> 204 | Admin |
| GET `/health/live` | Minimal process status | Public, no internals |
| GET `/health/ready` | 200/503 minimal readiness | Public, no secrets |

Successful creation normally returns 201; synchronous updates 200/204. Requests encountering an in-progress operation with the same idempotency key receive 202 and an operation reference; `GET /operations/:id` is available only to the initiating user or admin and exposes status/result references, not internal paths. No aggregate operation directory is exposed. The frontend polls this route when needed.

Pagination: stable ascending `_id` cursor, default 20/max 100; history uses descending version number. `total` reflects the complete authorized filtered set, not merely the page. Cursor carries position only, never trusted ACL/filter claims. Counts/pages can change under concurrent writes; snapshot-consistent multi-request pagination is not promised.

### Errors

Shape: `{error: {code, message, fieldErrors?, requestId}}`.

| Status | Meaning |
|---|---|
| 400 | Invalid fields/IDs, malformed multipart/query |
| 401 | Missing/expired session or invalid login |
| 403 | Visible resource but prohibited action; invalid CSRF |
| 404 | Nonexistent or inaccessible resource, including mismatched version/link |
| 409 | Lifecycle conflict, idempotency payload mismatch, final-admin constraint |
| 410 | Known expired/revoked public link; document unavailable to that link |
| 413 | File/request too large |
| 415 | Unsupported extension or content format |
| 429 | Rate limit |
| 500/503 | Sanitized unexpected/dependency error; log request ID |

Invalid/random public tokens return generic 404; known expired tokens may return 410 to support clear expiry UX. Cookie-authenticated mutations require CSRF and origin checks; public bearer reads never authorize workspace mutations.

## 6. Upload and publication algorithm

1. Authenticate/authorize before accepting the stream; create/claim a journal record using the idempotency key and unique document/version IDs. Bind an idempotency key to one actor/target/operation.
2. Stream one file to staging with a byte counter, checksum, deadline, and heartbeat. Stop at 5,242,881 bytes. Limit multipart overhead separately; don't buffer arbitrary bodies in memory.
3. Validate sanitized basename (maximum 255 characters, no controls/CRLF), extension, content evidence, nonempty body, and fixed document type. PDF requires a plausible PDF signature, not a malware-safety guarantee. TXT/CSV require valid UTF-8 and reject binary/NUL data; MIME headers are supporting hints, never the sole check.
4. Store verified size/hash/type and payload fingerprint in the journal; mark staged. Flush/close the file and atomically rename to its unique final key on the same volume. Mark finalized. File/directory synchronization where supported improves durability; disk/hardware guarantees remain limited.
5. Reload current actor and memberships; verify action and active lifecycle. A lifecycle revision captured for the operation fences a delete/restore cycle; a version upload does not increment that lifecycle revision.
6. In a retryable MongoDB transaction, verify/lock the document's active state/revision, atomically increment its version counter, insert the immutable version, set current-size/latest-version pointer, and mark the operation committed. Initial creation inserts document/version/committed journal together. Final file must exist before the transaction publishes references.
7. Return only after commit. Unique indexes and transactional counter increments retain both simultaneous versions, numbered by publication order. A duplicate request returns the original result, not another version.
8. On failure, retain the journal and transition to aborting where appropriate. Clean up only after checking whether a transaction actually committed; ambiguous commit responses must be resolved from durable operation/version state.

Do not store filesystem writes inside a transaction callback that MongoDB may rerun. A response lost after a successful commit is not evidence that the upload failed. Reusing a completed idempotency key requires matching the submitted payload; do not return another payload's result silently.

### Recovery ownership and races

API processes heartbeat upload leases. Recovery claims only expired leases with atomic compare-and-set and increments a fencing token. Every journal state transition/publication verifies ownership/fence; a stalled process that resumes cannot publish after losing its lease. Workers inspect journal state, final/staging existence, and committed version references before acting.

- Incomplete receiving files: abort and clean after timeout, because completeness cannot be proven.
- Verified staged/finalized files: finish rename/publication only if current authorization and document lifecycle still permit it; otherwise abort/clean.
- Final file present but journal still staged: recognize the unique key and verify checksum before proceeding.
- Committed version present: retain its file, mark journal committed if necessary; never delete it as an orphan.
- Unknown untracked file: quarantine/age-check and reconcile against all active journal/version references before removal.
- Disk-full/permission failure: keep retry state and surface an operational error; do not acknowledge publication.

After successful requests the required invariant is immediate: each committed version references an existing file and both successful concurrent uploads are represented. After crashes, temporary artifacts may remain journal-tracked until recovery; no claim of an atomic cross-filesystem/database commit is made.

## 7. Trash, restore, and purge algorithm

Soft delete transaction: authorize; compare active state; set trashed/deleter/deadline; increment lifecycle revision; revoke links. Never touch version bytes. A version publication races on the same document state/update, so publication either commits before deletion or fails/retries against trash.

Restore transaction: authorize; require trashed and `now < purgeAfter`; clear deletion fields; set active; increment lifecycle revision. Do not alter grants, versions, or revoked links.

Purge acquisition transaction: authorize manual purge or verify worker deadline; compare trashed state; set purging; increment lifecycle revision; create one durable purge operation. Deadline checks use current server time, not a client field. Restoration fails once purging wins.

Worker claims a lease, cancels/fences pending uploads for that document, and waits for receiving leases to end before deleting their files. Delete all committed-version files and tracked pending files idempotently (missing file counts as deleted). Retry failures with bounded exponential backoff. After file cleanup, transactionally remove versions, grants with document, links, and document metadata and complete the operation. Preserve failed job diagnostics until resolved.

If a worker crashes halfway, the purging marker prevents reads/restores and the journal enables another pass. Do not erase the only references to undeleted files. Delete is logical immediately; manual permanent deletion returns 202 while physical cleanup runs.

## 8. Public preview details

Create tokens using a CSPRNG; build URL from configured trusted origin, never an untrusted Host header. Validate allowed duration and calculate expiry on the server. Store no plaintext token. Metadata response includes remaining lifetime; clients compute a conservative deadline using request elapsed time and a monotonic timer instead of trusting browser wall-clock accuracy.

Use an app-controlled PDF renderer, not a raw embedded document viewer that survives UI expiry. Render PDF pages to canvases and clear/destroy them at expiry; revoke blob URLs and erase text/CSV DOM. Fetch content with no-store and no persistent client cache. If server expiry/revocation changes, clear preview before showing its error. Check immediately on focus, visibility return, and reconnect. Poll every five seconds while open; a failed status check clears content until revalidated.

All content requests recheck expiry and document state, including any implemented range request. In the initial design, preview uses a bounded full-file fetch (maximum 5 MiB) and range support is not required. Latest-version changes affect the next content fetch; live content push is not required. The UI shows explicit expired/revoked/unavailable states without exposing unrelated workspace data.

## 9. UI and state ownership

| Screen | Important behavior |
|---|---|
| Login | Inline validation, invalid-credentials state, pending button, safe redirect |
| Workspace | Debounced filename search, type filter, pagination, server capabilities, tombstone rows |
| Details | Current metadata/download; version list; upload version only if allowed |
| Sharing | User/group grants, role-aware permission choices, active links, one-time copy URL |
| Trash | Owner/admin content actions; recipients see restricted tombstones in workspace |
| Admin users/groups | Role changes, final-admin error, membership changes, group deletion confirmation |
| Public preview | Isolated viewer with remaining lifetime and explicit expiry/revocation state |

Server is the source of durable state. Re-fetch after mutations and on session refresh; refresh must not lose persisted grants/history/trash. Clear private client caches on logout. Do not persist tokens or document content in localStorage. On 401 redirect to login; on 403 refresh capabilities; on 404 avoid leaking stale document details.

## 10. Configuration and Docker plan

Proposed settings: `NODE_ENV`, `PORT`, `APP_ORIGIN`, `MONGODB_URI`, `STORAGE_ROOT`, `SESSION_TTL_SECONDS`, `PURGE_INTERVAL_SECONDS`, `UPLOAD_TIMEOUT_SECONDS`, `UPLOAD_CONCURRENCY`, and deployment-supplied database/seed credentials where applicable. Validate config at startup; `.env.example` contains placeholders and clearly labeled demo settings only.

Multi-stage Dockerfile builds contracts/frontend/backend and produces a non-root runtime image. Use separate build targets if needed for tests. API and worker share the file volume and compatible filesystem permissions. MongoDB has its own persistent volume and no default host port publication. Initializer establishes replica-set readiness before seed; API/worker start only after successful initialization. Seeding is idempotent and does not reset existing accounts. Never put real secrets in image layers or source control.

Implemented commands: `docker compose up --build` for the full app; `npm test` for policy/API authorization and integration tests using an isolated test database; `npm run test:e2e` for browser flows; `npm run typecheck` and `npm run lint` for static checks. README states prerequisites, browser-channel options, and setup instructions. Actual results are in VERIFICATION.

## 11. Verification matrix

Tests must exercise real route boundaries and database transactions, not just mocks of policy decisions.

| Area | Required cases |
|---|---|
| Roles/actions | Admin/editor/viewer × action, owner/non-owner, none/view/edit grants; anonymous rejection |
| Isolation | Bob cannot discover Charlie's private document through list/search/count/details/content/history/version IDs/grants/links/operation IDs |
| Grant aggregation | Direct/group maximum; multiple groups; viewer cap; direct viewer edit rejection; editor cannot grant edit |
| Immediate changes | Same session after role downgrade; remove group member then next read/write denied; other grants still preserve access |
| Admin guard | Concurrent final-admin demotions cannot leave zero admins |
| Trash | Recipient tombstone field allowlist; no content/history; owner/admin content; viewer owner read only; restore exact grants/versions |
| Retention | Boundary at exactly seven days; restore/purge race; downtime catch-up; missing file and retry |
| Public links | Anonymous scope; invalid token; exact expiry; open preview clears; early revocation; trash revokes; restore does not revive |
| File safety | Each supported type, unsupported/mismatched type, invalid UTF-8, empty file, byte limit/boundary, filename traversal/CRLF |
| Concurrent uploads | Barrier-controlled overlap before either finishes; two success responses, two distinct numbers/files, correct hashes, valid latest pointer |
| Upload recovery | Inject failures after staging, rename, before/after transaction commit; retry same key; payload mismatch; expired lease fencing |
| Delete recovery | Crash after some file removals; resume without content exposure or abandoned references |
| Web security | Missing/wrong CSRF, stale sessions, cookie settings, token redaction, escaped malicious text, rate limits |
| Runtime | Clean Compose boot/seed, readiness, application restart persistence, worker cleanup, static build/type/lint checks |

Inject a clock into service/policy tests for exact expiry/retention boundaries. Browser expiry tests may use a test-only fixture or controlled clock; never expose a production API that bypasses duration validation. Use real ephemeral file directories and test MongoDB replica-set transactions for concurrency/recovery tests. Document test results and anything the environment cannot execute.

## 12. Module sequence and review points

1. Approval of PRD/HLD/LLD, then scaffold/config/schema/seed and Docker infrastructure.
2. Authentication/policy with route authorization tests; review role/ACL behavior.
3. Documents/storage/versions with concurrency and recovery checks; review failure behavior.
4. Grants/groups/admin changes; verify current-session enforcement.
5. Trash/restore/purge worker; verify lifecycle and race behavior.
6. Temporary links/controlled preview; verify expiry and accepted copying limitations.
7. Complete UI integration, full test pass, clean startup check, README, architecture synthesis, decision notes, demo evidence, and honest limitations.

Explain material decisions and changes as modules are implemented. User approval of documents is required before step 1's implementation work begins. Any later discovery that changes permissions or accepted guarantees should be recorded and surfaced for review.
