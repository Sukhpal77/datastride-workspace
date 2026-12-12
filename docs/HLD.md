# High-Level Design — Secure Document Workspace

Status: **Approved for implementation on 12 December 2026.**  
Prepared: 12 December 2026  
References: [PRD](PRD.md), [LLD](LLD.md).

## 1. Architectural approach

Use a modular monolith: React/TypeScript frontend, Express/TypeScript API, MongoDB, private local files, and a background worker. This exposes an explicit server boundary for authorization tests without introducing service-to-service complexity. A worker is a second runtime of the same backend codebase, not a separate business service.

The subsequently approved refactor implements routes → controllers → services → repositories/private storage, with centralized middleware, policies, and response mappers. React separates pages/components from feature hooks, session state, and typed API services. See [REFACTORING](REFACTORING.md) for the implemented structure; product scope and authorization remain unchanged.

Compose runs the application, MongoDB as a single-node replica set, a one-shot database initializer/seed job, and the worker. Production-style application build serves React and APIs from one origin. Development uses a frontend proxy. The user's subsequent request authorized implementation of this baseline.

```mermaid
flowchart TD
    U[Authenticated browser] -->|Session cookie and API request| API[Express route boundary]
    P[Anonymous preview] -->|Bearer link URL| PUBLIC[Public link boundary]
    API --> AUTH[Session and current user context]
    AUTH --> POLICY[Central action policies]
    POLICY --> SERVICES[Document / sharing / admin services]
    PUBLIC --> LINKS[Expiry and revocation checks]
    LINKS --> SERVICES
    SERVICES --> DB[(MongoDB replica set)]
    SERVICES --> FS[Private local file volume]
    WORKER[Retention and recovery worker] --> DB
    WORKER --> FS
    SERVICES -->|Authorized stream or DTO| API
    API --> U
    LINKS -->|Restricted preview data/content| P
```

The filesystem is never published through static middleware. Public links have a separate narrow interface; possessing a link never creates an authenticated workspace session.

## 2. Components and responsibilities

| Component | Responsibility |
|---|---|
| Web workspace | Login, list/search/filter, details/history, upload, grants, groups/admin, trash |
| Public preview | PDF preview or escaped text/CSV rendering; expiry state and revocation checks |
| Route boundary | Parse/validate request, authenticate, enforce action policy, map errors and responses |
| Policy module | Current-role cap, ownership, effective grants, trash behavior, response visibility |
| Services | Business invariants and workflows; call policies before mutations/publication |
| Repositories | Permission-scoped queries, transactions, indexes, compare-and-set lifecycle operations |
| Storage adapter | Stream to staging, verify size/type/checksum, rename, read, remove safely |
| Worker | Seven-day purge, retryable cleanup, interrupted-operation reconciliation |
| Shared contracts | Request/response schemas and API types; never expose database records directly |

## 3. Data design and discovery

MongoDB stores users, hashed sessions, groups, document metadata/grants, immutable version records, hashed share links, and durable file-operation records. File bytes live on a private persistent volume. See LLD for exact fields/indexes.

Keep grants on a document so sharing state travels with trash/restore. Keep versions in a separate collection to avoid an unbounded version-history array and MongoDB document-size growth. Grants are bounded by this exercise's small user/group population; large ACLs would need a separate indexed collection and revised query strategy.

On each authenticated action, load current user role and query current group memberships. For non-admin lists, select documents where the user owns the document or matches a direct/group grant. Apply active/trash state, type, and filename search in MongoDB before pagination/counting. Batch owner/deleter names; never perform an authorization query per list row.

Index owner IDs, grant subject pairs, group members, lifecycle/retention fields, and document version numbers. An escaped substring search can still scan the authorized candidate set; a normal B-tree cannot efficiently solve arbitrary substring search. At scale, add a permission-aware search index and validate candidates against the source permissions.

## 4. Request flow and authorization

1. Request receives a request ID, bounded parsing, and schema validation.
2. A protected-route wrapper validates the opaque session and loads current user/group context.
3. Document lookup uses the caller's visibility predicate. Inaccessible and nonexistent resources return the same not-found shape.
4. Policy evaluates the specific action against role, ownership, effective grants, and lifecycle state.
5. Service performs the operation. Uploads check authorization again after streaming and before publication.
6. Return a purpose-built DTO or authorized file stream; do not serialize raw database documents.

Every protected route declares its action through the wrapper. A route inventory test verifies authentication/policy coverage. Public routes are explicitly enumerated and use link policy checks instead. UI buttons reflect server-reported capabilities but are never an access control.

Effective grant is the maximum of matching direct/group grants. Admin overrides document ACLs; editor owners manage their documents; shared editors can add versions only with edit access; viewers cannot mutate even if an edit grant remains stored after demotion.

Trashed documents produce a restricted tombstone for recipients, with filename/deleter/deletion time only. Owner/admin receive trash content access; viewer owners retain read access but cannot restore/delete. Expired retention or purging state blocks content for everyone.

## 5. Temporary link lifecycle

Creation requires current owner/editor or admin authority on an active document. Generate a cryptographically random token, store only its hash and absolute expiry, and show the full URL once. Active-link lists return metadata and management IDs, not reconstructible tokens.

Each metadata/content request validates token hash, server time, revocation, and document state. It exposes only current preview content, safe filename/type, remaining lifetime, and minimal preview metadata. It exposes no grants, owner directory, siblings, or history. Use no-store responses and no-referrer policy; redact raw token paths from logs. No third-party assets are loaded by the preview.

The frontend renders PDF in an application-controlled viewer; text/CSV is escaped, never HTML. It schedules expiry using server-provided remaining time, clears canvases/text and object URLs, and shows “Link expired.” It checks on focus/reconnect and polls every five seconds for early revocation. Server checks remain authoritative even if the client is modified. Known expiry clears locally without depending on a successful poll; an unsuccessful status check clears the preview until access is confirmed again.

Early revoke records a timestamp. Deletion revokes all current links and immediately blocks link use through document-state checks. Restore never resurrects them. A current owner/admin can revoke a link even if its creator has been demoted.

Accepted limits: link forwarding is possible; no identity is established for the bearer; a recipient can save received bytes/screenshots; already transmitted content cannot be withdrawn. Preview download controls are hidden, not a DRM guarantee. A stream already in flight is not recalled, but future requests are refused.

## 6. Document deletion lifecycle

```mermaid
stateDiagram-v2
    [*] --> Active
    Active --> Trashed: authorized delete
    Trashed --> Active: restore before retention deadline
    Trashed --> Purging: permanent delete or seven-day expiry
    Purging --> Removed: all files and metadata cleaned
    Purging --> Purging: retry interrupted cleanup
    Removed --> [*]
```

Soft delete preserves metadata, versions, and ACLs; records deleter/time/deadline; revokes links; and increments a document lifecycle revision. Shared users see a tombstone through their current grants. Grants cannot be edited while trashed. Group changes still take effect because memberships are evaluated live.

Restore checks the deadline and transitions atomically back to active; versions/grants remain intact. Purge acquisition uses a compare-and-set so restore and purge cannot both win. Once purging begins, reads and writes are denied. A durable job deletes files idempotently and removes metadata only after cleanup succeeds. MongoDB TTL must not delete document records before filesystem cleanup.

## 7. Concurrency and partial failures

MongoDB supports atomic single-document operations and multi-document transactions on replica sets. Transactions will protect version records, sequence allocation, and latest-version pointers, but cannot atomically commit a local filesystem write. A durable operation journal bridges the boundary. [MongoDB transaction documentation](https://www.mongodb.com/docs/manual/core/transactions/)

Each upload has a unique version ID/storage key and staging file. Record its intent before writing; validate and finalize the file; then publish version metadata transactionally with the document counter/latest pointer and operation state. Concurrent transactions retry transient conflicts without reusing another upload's file. “Latest” means last committed publication, not last upload started.

An interrupted operation remains tracked. A leased recovery worker reconciles its state against files and version metadata, completes an eligible publication, or removes an abandoned file after recording the decision. It never deletes a committed version. Pending uploads encountering trash, purge, or lost rights fail publication and are cleaned up.

Retries with the same idempotency key must not create duplicate versions. Idempotency key reuse with a different payload is rejected. Journal leases, lifecycle revisions, and unique indexes support coordination across application processes; correctness must not rely on an in-memory mutex.

## 8. Role and membership changes

Opaque sessions store identity only. Role/group grants are not trusted from client state or embedded long-lived JWT claims. Every next action reloads role and memberships. An acknowledged removal immediately changes future document queries and content requests; other direct/group grants can still preserve access.

For uploads, recheck near publication after transfer finishes. Bytes already returned by an earlier authorized request cannot be retracted. Strict cancellation of already executing actions at the exact instant of a role change is not promised. The PRD defines this boundary explicitly.

## 9. Security and threat-model note

Defenses follow server validation, secure cookie, and related guidance in [Express security best practices](https://expressjs.com/en/advanced/best-practice-security/). Actual control verification is recorded in VERIFICATION; this design alone is not proof of correctness.

1. Guessing document/version IDs: scope lookups and use indistinguishable not-found errors, including counts and trash DTOs.
2. Forged roles/grants or stale sessions: derive current capabilities on the server for every request and enforce role caps.
3. Path traversal and spoofed uploads: generated storage keys, bounded streams, extension/content checks, safe download names, and private storage.
4. XSS and hostile content: escaped text/CSV, isolated PDF preview, restrictive headers, and no raw uploaded HTML execution.
5. CSRF/session theft and brute force: CSRF tokens/origin checks, HttpOnly/SameSite cookies, secure cookies under HTTPS, hashed session tokens, and rate limits.
6. Leaked bearer links: high entropy, hashed storage, short lifetimes, revocation, no-store/no-referrer, and log redaction; intentional forwarding remains possible.
7. Races and interrupted operations: transactions, uniqueness constraints, lifecycle compare-and-set, durable journals, leases, and recovery tests.
8. Malware, determined disk exhaustion, host compromise, and saving displayed content are not fully addressed; antivirus/quota infrastructure and DRM are outside this exercise.

## 10. Local runtime and operational behavior

After implementation, the intended single command is `docker compose up --build`. Database initialization waits for MongoDB, initiates the replica set, and runs an idempotent seed before the app/worker become ready. No runtime secrets are baked into images; local demo credentials are explicitly labeled and never reused for deployment. Exact image/dependency versions will be pinned during implementation.

Persistent named volumes hold MongoDB data and private file bytes. Temporary and final upload directories share a filesystem so rename is atomic. Startup checks ensure paths are writable. Readiness verifies database availability and storage access; liveness checks the process. Worker failures surface in logs/health rather than silently claiming retention cleanup succeeded.

Structured logs include request/operation IDs and sanitized errors. They exclude passwords, raw session/link tokens, and file contents. MongoDB authentication and external exposure must match the local Compose design; the database is not published to the host by default. Production runtime secrets are supplied by the deployment platform.

## 11. AWS deployment design only

Replace local storage with private S3 through the storage adapter; host MongoDB using Atlas on AWS or an appropriately managed replica set. Run API and worker containers on ECS/Fargate behind an HTTPS ALB. Store secrets in Secrets Manager, use task IAM roles and private networking, and build/deploy through CI with versioned images and checks.

Keep downloads private by proxying authorized reads through the application where immediate checks matter. Short-lived signed S3 URLs are an optional efficiency tradeoff: they can remain usable until their own expiry after an ACL/link change. Do not claim immediate revocation if choosing that path. Use backups, restore drills, encryption, monitoring, and lifecycle policies consistent with application retention rather than silently deleting active versions.

## 12. Multiple application copies

| Single-host issue | Required production change |
|---|---|
| Per-host local files differ | Shared object storage; do not rely on sticky sessions |
| Process-local session/permission caches | Shared MongoDB sessions; fresh permissions or reliable cache invalidation |
| Process-local rate limits | Shared rate limiter, such as Redis-backed limits |
| Duplicate workers | MongoDB job leases, fencing, idempotent processing, or managed queue |
| Process-local upload locks | Database transactions/unique constraints and durable operation ownership |
| Repeated startup seed/index work | One migration/initialization job and idempotent seed |
| Uneven clocks | UTC/NTP; server-side absolute expiry; monitor skew |

## 13. Deliberate tradeoffs and next work

Prioritize required authorization and recovery over optional extras. Limitations to document: no malware scanner, no total storage quotas, no prevention of copied previews, one local host, substring-search scaling limits, finite public-revocation polling delay, and no protection against total disk loss. Further work: production backups/quotas/scanning, stronger observability, audit history, object storage, search indexing, and load testing.

The brief's concise document named ARCHITECTURE is provided in [ARCHITECTURE.md](ARCHITECTURE.md). Reviewable detail lives here and in LLD; actual execution evidence is maintained in VERIFICATION.
