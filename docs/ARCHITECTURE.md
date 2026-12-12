# Architecture

The implementation follows the approved [PRD](PRD.md), [HLD](HLD.md), and [LLD](LLD.md). This is the concise assessment architecture document; detailed contracts and assumptions remain in those documents.

The approved modular refactor separates HTTP controllers, business services, MongoDB repositories, policies, middleware, and local file storage. The browser separates pages/components, session state, hooks, and typed API services. [REFACTORING](REFACTORING.md) describes the boundaries and compatibility fixes.

## 1. Components and request flow

```mermaid
flowchart LR
    Browser[React browser] --> API[Express API]
    API --> Boundary[Session / current role and groups / action policy]
    Boundary --> DB[(MongoDB replica set)]
    Boundary --> Files[Private local file volume]
    Guest[Anonymous preview] --> Link[Token hash / expiry / revocation]
    Link --> DB
    Link --> Files
    Worker[Recovery and retention worker] --> DB
    Worker --> Files
```

Express serves the production React build from the same origin as `/api`. Authenticated content is streamed only after authorizing the parent document. No uploaded file is publicly mounted. Anonymous preview routes are narrow bearer-token reads and never create workspace sessions. API and worker share a private volume; MongoDB stores metadata, not file bytes.

## 2. Data model and discovery

Collections hold users, hashed sessions, flat membership groups, document metadata with grants, separate immutable versions, hashed expiring links, operation journals, and a final-admin transaction guard. Versions are separate to avoid unlimited document growth. Files have unique server-generated keys; display filenames never become filesystem paths.

Discovery filters by owner or direct/group grants before search, type filtering, counting, and pagination. Relevant ownership/grant/membership/retention/version fields are indexed. Owner and deleter names are fetched once per page. Substring search is escaped and literal, but will scan authorized candidates at scale; a dedicated permission-aware search index would be needed for very large datasets.

## 3. Authorization

Every protected route uses a registered session/role boundary. Session records identify users; each action loads current role and group IDs from MongoDB. `policies/document.policy.ts` combines direct/group grants and caps them by current role. All document actions use that policy; capabilities returned to the UI are hints, not enforcement.

Admin overrides ACLs; editor owners manage their documents; shared editors need edit grants to add versions; viewers never mutate workspace data. Inaccessible IDs return indistinguishable not-found errors. Version IDs are checked with the authorized parent document. Lists and counts share their visibility predicate. Shared trash recipients receive only a filename/deleter/time tombstone.

## 4. Temporary links

Current owner/editor or admin creates a random 256-bit bearer token; only its SHA-256 hash is stored. Full URLs appear once. Metadata lists do not expose usable tokens. Every public request checks expiry, revocation, and active document state. Links expose only the latest committed preview, not history, directory, sharing, or other documents.

PDF uses application-owned canvases; TXT/CSV uses escaped text. The browser clears at the server-supplied lifetime deadline, rechecks on focus/reconnect, and polls every five seconds for revocation. Failed revalidation clears content. Responses are no-store with no-referrer protection, and raw URLs/tokens are not logged. Saving delivered bytes/screenshots and forwarding a link remain possible; this is not DRM. Previously transmitted bytes cannot be recalled.

## 5. Deleted document lifecycle

Soft delete transactionally changes active to trashed, records deleter/deadline, increments lifecycle revision, and revokes links. Versions and grants stay intact. Current memberships determine tombstone visibility. Owner/admin can read retained trash; viewer owners cannot restore/delete. Restore before seven days clears deletion fields without touching grants/history and never revives links.

At the deadline, content/restore are denied independently of worker progress. A compare-and-set acquires the purging state so restore and purge cannot both win. The worker deletes files idempotently and removes metadata only after successful cleanup. Failures remain tracked and are retried; no document TTL removes the only file references.

## 6. Current-session role/group changes

No long-lived JWT permission claims or process-local ACL caches are trusted. Role and membership changes apply on the next server action in existing sessions. Uploads recheck before publication. Other surviving direct/group grants can preserve access after group removal. The browser refreshes capabilities after explicit refresh; server enforcement does not depend on that refresh. Already executing requests cannot retract content already delivered.

## 7. Concurrency and partial failures

Uploads create journal records before writing staging files. Each file/version has a unique ID/key. Validation records size, hash, type, and filename, then rename finalizes the file on the same volume. A MongoDB transaction allocates a version number, inserts the immutable version, updates latest metadata, and commits the journal. Concurrent transactions retry; latest is commit order. File writes are outside retryable transaction callbacks.

Filesystem and MongoDB cannot commit atomically. Recovery leases/fencing prevent stale owners from publishing after worker takeover. Recovery reconciles staging/final files and committed metadata, finishes eligible verified uploads, and cleans abandoned transfers. Ambiguous commit responses are checked against durable state before cleanup. Purge jobs survive partial file removals and retry missing files safely. Disk loss/hardware write durability remain outside the exercise guarantee.

## 8. AWS production design

Run containers on ECS/Fargate behind an HTTPS ALB, use a MongoDB replica-set service such as Atlas on AWS, and replace the file adapter with private S3. Use task IAM roles, Secrets Manager, private networking, backups, restore drills, monitoring, and CI image deployment. Proxy content where every-request authorization matters; signed object URLs introduce their own validity window and cannot promise immediate revocation before expiry.

## 9. Several application copies

Local files diverge across hosts, so use shared object storage. Shared MongoDB sessions and current authorization eliminate sticky-session dependence. Replace in-process rate limiting with a shared limiter. Coordinate jobs through durable leases/fencing or a queue. Keep transactional version allocation and unique keys; do not introduce per-process upload locks. Run seed/index initialization as a dedicated job and synchronize clocks. Test crash/lease behavior before treating this local implementation as distributed production infrastructure.

## 10. Deliberate exclusions and next work

Registration/reset/SSO, ownership transfer, audit dashboard, CSV analysis service, cloud deployment, and local S3 emulation are outside scope. Next work includes quotas, malware scanning, production backups/monitoring, distributed rate limiting, scalable search, and broader browser/accessibility coverage. Actual executed checks and remaining limits are maintained in [VERIFICATION](VERIFICATION.md) and [LIMITATIONS](LIMITATIONS.md).
