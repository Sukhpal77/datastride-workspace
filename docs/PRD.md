# Product Requirements Document — Secure Document Workspace

Status: **Approved for implementation by the user's subsequent request on 12 December 2026.**  
Prepared: 12 December 2026  
Source: `Datastride_Full Stack_Technical_Assessment.md`, supplied by the user.  
Related documents: [HLD](HLD.md), [LLD](LLD.md).

## 1. Purpose and authority

Build a secure workspace for uploading, finding, versioning, and sharing documents. Correct server-side permissions and demonstrable behavior are the primary goals.

The assessment is a requirements source, not independent authorization to execute its submission, deployment, or timebox steps. The original documentation-only approval gate was satisfied by the user's subsequent explicit request to implement this design. Significant design changes still require approval.

The brief describes a 2.5-hour assessment. Its actual start and stop times have not been provided. Do not assume a deadline has begun or claim that all proposed work fits within it. Once a deadline is supplied, prioritize authorization and required challenge features and record incomplete work honestly.

## 2. Scope and technology constraints

Required by the assessment: TypeScript, MongoDB, server-side APIs, either Next.js or React with Express, and local server file storage. Proposed stack: React and Express, both using TypeScript.

Required by the user's broader request: input validation, error handling, suitable tests, Dockerfiles, Docker Compose, complete application verification, README setup instructions, and documented limitations. Docker remains in scope even though the assessment calls it a bonus.

Excluded: registration, password reset, SSO, cloud deployment, ownership transfer, document editing in the browser, and optional audit dashboard/CSV analysis/S3-compatible service. AWS and multi-instance operation are design topics, not deployment tasks.

## 3. Personas

| Seed user | Initial role | Expected behavior |
|---|---|---|
| Alice | Admin | Manage all documents, users' roles, groups, and sharing |
| Bob | Editor | Create and manage owned documents; collaborate where granted |
| Charlie | Editor | Same as Bob; prove isolation between editors |
| David | Viewer | Read only what is available to him; never mutate workspace data |

Seed credentials must be documented as local demonstration credentials, with hashed passwords in MongoDB. Seeding must not reset role changes on every restart.

## 4. Functional requirements and acceptance criteria

| ID | Requirement | Acceptance criteria |
|---|---|---|
| FR-01 | Authentication | Four seeded accounts can sign in/out; protected APIs reject anonymous access; refresh preserves a valid session. |
| FR-02 | Upload | Admins/editors can upload a supported file; invalid types, empty files, and files over the agreed byte limit receive clear errors; rejected uploads leave no permanent untracked file. |
| FR-03 | Metadata | Store/display filename, owner, type, current size, creation time, and update time; each version retains its own size/uploader/time. |
| FR-04 | Discovery | Search filenames and filter type; only visible documents contribute to items and counts; results paginate deterministically. |
| FR-05 | Read/download | Authorized users can download current and earlier versions; all versions inherit the parent document's current access rules. |
| FR-06 | Individual sharing | Owners/admins grant/revoke access to specific users; editor owners grant view only; direct edit grants to viewers are rejected. |
| FR-07 | Authorization | Roles cap document grants; guessing an inaccessible document/version ID exposes neither existence nor metadata. |
| FR-08 | Versions | Authorized editors/admins add immutable versions; simultaneous successful uploads both appear exactly once with distinct version numbers and preserved files. |
| FR-09 | Soft delete | Delete moves an active document to trash and records who/when; current shared recipients see a restricted tombstone in their document list. |
| FR-10 | Trash access/restore | Owner/admin can read trashed content; an owner with a mutation-capable role or admin can restore or permanently remove it; restore preserves versions and grants. |
| FR-11 | Retention | At seven days, restoration/content access ends; background cleanup removes files and metadata and retries interruptions. |
| FR-12 | Public links | Owner/admin creates a temporary view link, lists active links, and revokes it; an anonymous visitor can preview only the associated document. |
| FR-13 | Active link expiry | An open preview clears content at expiry and displays “Link expired”; further server requests are denied even if the client bypasses its timer. |
| FR-14 | Live role changes | Admin changes a user's role; the next server action in an existing session uses the new role. |
| FR-15 | Groups | Admin manages groups/membership; grants to groups combine with direct grants; removal immediately removes inherited access on the next action. |
| FR-16 | Interface | Responsive login, workspace, details/history, upload, sharing, trash, admin, and public preview screens include loading/empty/error/validation states. |
| FR-17 | Authorization tests | One documented command exercises every role/action plus ownership, grant, group, trash, anonymous link, and guessed-ID cases. |
| FR-18 | Reproducible delivery | Clean checkout starts using the documented Compose command, initializes MongoDB, seeds users, and retains data/files across restart. |

This table defines acceptance criteria. Actual implementation/test evidence is maintained in [VERIFICATION](VERIFICATION.md).

## 5. Proposed authorization behavior

Every grant is evaluated against the current role. A viewer may establish/end their login session, but cannot change workspace documents, grants, links, groups, or roles.

| Document action | Admin | Editor owner | Editor + edit grant | Editor/viewer + view | Viewer owner after downgrade |
|---|---|---|---|---|---|
| Read active content/history | Yes | Yes | Yes | Yes | Yes |
| Create a new owned document | Yes | Yes | Yes | Editor only | No |
| Add version to this document | Yes | Yes | Yes | No | No |
| Manage grants | Yes: view/edit | Yes: view only | No | No | No |
| Manage public links | Yes | Yes | No | No | No |
| Move to trash | Yes | Yes | No | No | No |
| Read trashed content/history | Yes | Yes | No | No | Yes |
| Restore/permanent delete | Yes | Yes | No | No | No |

Unrelated users have no document access. Admins alone manage roles/groups. Shared recipients see a tombstone while their current direct/group grants still provide visibility; those grants do not permit trashed content access.

## 6. Assumptions requiring review

| ID | Gap or ambiguity | Proposed decision |
|---|---|---|
| A-01 | Meaning of edit access | Allows adding a version, not sharing/deleting another person's document. Only owners/admins share or delete. |
| A-02 | Edit group with viewer members | Permit an admin's group edit grant, but cap each viewer at view. Never create a direct edit grant to a current viewer. Existing stored grants survive role changes but are capped on every request. |
| A-03 | Owner becomes viewer | Ownership preserves visibility, including owned trash content; role prevents every workspace mutation. |
| A-04 | Trash visibility versus group removal | Preserve grant records, not a permanent membership snapshot; current membership determines tombstone access. |
| A-05 | Sharing/link behavior in trash | Freeze grants and link creation until restore; revoke existing links on deletion permanently. Restore does not revive public links. |
| A-06 | Link revocation authority | Current owner/admin manages all links on that document, including ones created by a former admin. A demoted creator gets no extra rights. |
| A-07 | Public view-only strength | Hide download controls; use isolated preview and no-store responses. Anyone receiving content can still save it or capture screenshots. No DRM claim. |
| A-08 | Link duration/target | Allow 15 minutes, 1 hour, or 24 hours; link targets latest committed version, with no anonymous version browsing. |
| A-09 | Active preview behavior | Server expiry is authoritative; client uses returned remaining time and checks on focus/reconnect. Poll every 5 seconds for early revocation; clear immediately at known expiry. Already received bytes cannot be recalled. |
| A-10 | File byte limit/type | Interpret 5 MB as 5 MiB (5,242,880 bytes), accept nonempty PDF or UTF-8 CSV/TXT, and keep type fixed across versions. CSV parsing/metadata analysis is excluded. |
| A-11 | Filename/search | Duplicate names allowed; sanitize display/download names; search is literal case-insensitive substring, not user regex. |
| A-12 | Deletion timing | Retention is seven elapsed 24-hour periods in UTC; cleanup runs each minute while worker is healthy and catches up after downtime. Expired trash is inaccessible before physical cleanup finishes. |
| A-13 | Concurrent changes | An action beginning after an acknowledged role/membership change must use it. An already authorized request cannot retract delivered bytes. Upload authorization is checked again before publication. |
| A-14 | Admin safety | Prevent demotion of the final admin, including concurrent attempts. No user deletion or ownership transfer. |
| A-15 | Operational limits | Local single-host exercise; upload stream timeout/concurrency limits protect resources. No document-count/user-quota product limits unless later agreed. |

## 7. Non-functional requirements

- Security: deny by default; server-side access checks; private storage; hashed credentials/session/link tokens; CSRF and login abuse defenses; explicit input schemas; no secret/token logging.
- Consistency: unique immutable version files; transactional metadata; retryable file lifecycle; database-backed coordination rather than process-only locks.
- Privacy: inaccessible IDs use indistinguishable not-found responses; public and tombstone DTOs expose only required fields; counts use the same access predicate as lists.
- Maintainability: feature modules, shared API contracts, one policy layer, injectable clock/storage for tests, centralized errors, documented decisions.
- Usability: keyboard-accessible controls, labeled fields, responsive layout, confirmations for destructive actions, stable feedback after failed requests.
- Performance: paginated lists (default 20, maximum 100), bounded streaming uploads, indexed permission lookups, and no per-result permission query loop. No numeric latency target is supplied; measure rather than invent an SLA.
- Durability: MongoDB and files survive application/container restart; recovery handles recoverable partial operations. Host disk loss is outside local guarantees.

## 8. Verification and deliverables

Planned tests: policy matrix, API integration with real MongoDB semantics, concurrent uploads, crash/retry recovery, file validation, browser main flows, active public expiry, and clean Compose startup. See LLD for cases.

After approval, deliver application source, Dockerfiles/Compose, `.env.example`, README with seed/setup/demo credentials/assumptions, architecture documentation, 5–10-line threat model, decision notes, demo screenshots or recording, and honest limitations. Provide the brief's specifically named `ARCHITECTURE.md` later as a concise synthesis of HLD/LLD; these review documents do not waive that submission requirement.

Preserve the complete AI conversation through the client's export/shared-link capability where available; a curated decision log is not a complete transcript. Do not fabricate an export or claim access to unavailable history. Remove secrets and unrelated conversation content from submission.

## 9. Approval gate

The user approved implementing this baseline in the subsequent request. Keep scope, A-01 through A-15, and the permission matrix as the baseline; seek approval before significant changes. Record verification and known limitations separately.
