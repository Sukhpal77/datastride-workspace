# Decision and correction log

## Authorization to proceed

The user explicitly approved implementing the existing PRD/HLD/LLD in the subsequent request. No stack, role semantics, or core scope change has been introduced. Review-stage statements in the original documents are superseded by that approval.

## Implementation decisions

- React/Express modular monolith; one package/lockfile keeps the local assessment setup simple. Source is separated into browser, API, contracts, seed, and tests rather than publishing internal packages.
- MongoDB replica-set transactions coordinate version publication; filesystem operations use a durable journal because database transactions cannot roll back file writes.
- Server-generated unique storage keys prevent concurrent upload overwrites. Version sequence/latest pointers are committed together.
- Roles/groups are queried on every action; UI capabilities never authorize a request.
- Preserve document grants/versions through trash; revoke public links permanently to avoid unexpectedly reviving distributed bearer URLs after restore.
- App-controlled PDF canvases allow clearing an open preview. The recipient can still save content, which is explicitly accepted in the approved requirements.
- CSRF tokens are random session-bound synchronizer values stored server-side; session bearer tokens themselves are hashed. CSRF values are not authentication credentials and are returned only to the authenticated same-origin frontend.
- The initial lint gate used strict TypeScript checks with Prettier formatting. The approved refactor subsequently added ESLint, React hook rules, and backend layer-boundary rules alongside those checks.

## Corrections made during verification

- Corrected Vitest discovery: the Vite frontend root initially caused tests to be searched under `apps/web`; a separate root-level Vitest config fixes it.
- Removed an unsupported PDF.js option caught by TypeScript instead of bypassing the type checker.
- Corrected a missing configuration brace caught by the production build.
- Corrected Docker's npm lifecycle policy: current npm rejects project-scoped `--allow-scripts`; use package-level `allowScripts` for the two required native/build dependencies and deny the memory-server postinstall download.
- Extended the first MongoDB test setup timeout after the initial 180-second download timeout; this does not hide failing application assertions.
- Isolated rate-limit stores between API test scenarios so their independent seeded logins do not consume another scenario's quota.
- Set the multipart stream ceiling one byte above the inclusive file limit, with exact validation after streaming; this avoids rejecting a file of exactly 5 MiB.
- Compare CSRF byte lengths before constant-time equality so malformed Unicode headers cannot trigger a length exception.
- Added an accessible sign-out label after browser testing exposed the icon-only control's missing name.
- Made group checkboxes reflect pending membership changes immediately, with rollback to server state if saving fails; browser tests caught the original controlled-input flicker.
- Split HTTP registration into authentication/document/sharing/admin modules and lazy-loaded the public PDF preview so the workspace does not download the PDF renderer unnecessarily.
- Production dependency auditing found advisories in the initial driver/renderer versions. Updated to MongoDB driver 7.10.0 and PDF.js 6.5.438, then repeated tests. References: [MongoDB SRV advisory](https://github.com/advisories/GHSA-qmhq-mh7j-xr7c), [MongoDB OIDC advisory](https://github.com/advisories/GHSA-c5cf-gf4q-92vj), [PDF.js advisory](https://github.com/advisories/GHSA-hq66-cqwq-w95j).
- Adapted PDF teardown to its loading task after the updated type definitions caught the removed document-proxy destroy method. The production build now type-checks both browser and server sources before emitting assets.
- Pinned verified Node/Mongo container digests; npm lockfile pins package resolutions.
- Screenshot review caught the preview's initial countdown showing zero until the first interval tick; initialize it from the verified remaining lifetime and rerun the browser flows.

## Evidence and AI history

### Approved modular refactor

- The user approved the refactoring plan before changes began. HTTP paths, success payloads, cookie semantics, permission rules, and stored collections were retained.
- Split the combined context/storage/routes into explicit configuration, models, schemas, repositories, services, controllers, middleware, policies, mappers, storage, and jobs. Dependency wiring uses ordinary constructors.
- Split React into pages/layouts, feature/UI components, session state, typed API services, and cancellable hooks. Client validation reuses Zod and shared constants. The upload polling timeout now reports pending processing instead of false success.
- The unchanged 510-test baseline caught an authorization/validation ordering regression during extraction; restored the existing private-ID 404 behavior before proceeding.
- A new concurrent group-grant/deletion test proved that writing an unchanged timestamp does not guarantee a transaction conflict. Replaced that touch with an internal revision increment and excluded it from all group responses; no existing-record migration is required.
- Added ESLint hook and backend-layer rules. Kept real MongoDB integration tests and added targeted frontend/worker/error/configuration/file-validator unit coverage.
- Browser tests now use POM and separate fixtures/files/helpers, reset their private database/clock for each case, and fail on unhandled browser errors. Added modal focus, background inertness, keyboard, and validation-message checks.
- Worker waits are abortable; recovery scans use cursors/directory iteration. Startup errors and job failures use sanitized structured logs.
- Build cleanup verifies its generated `dist/` target before removal, eliminating stale compiled copies of deleted modules. Docker omits documentation from its build context, retains non-root execution, and prunes development dependencies.
- Moved the Docker smoke check to `tests/runtime`; cleanup restores the original demo role and schedules only its own document for purge.
- See [REFACTORING](REFACTORING.md) and the updated verification record for the final structure and actual results.
- The full dependency audit also identified development-only advisories inherited from the original test tools. Updated Vitest to 5.1.2 and mongodb-memory-server to 12.0.0. Registry peer/engine metadata and the [Vitest migration guide](https://main.vitest.dev/guide/migration/) confirmed compatibility with the existing Node 24/Vite 7 stack; no application framework upgrade was needed. The subsequent full audit reports zero advisories.

Actual validation results are recorded in [VERIFICATION](VERIFICATION.md). Tests are not considered passing merely because they were written. No full AI transcript export has been generated: the user must use the client's complete-conversation export/shared-link facility. This log is intentionally a decision record, not a substitute transcript.
