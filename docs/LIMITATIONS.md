# Known limitations

This file distinguishes accepted scope limits from verification still in progress. See [VERIFICATION](VERIFICATION.md) for final test results.

- Public preview cannot prevent saving bytes, screenshots, or deliberate bearer-link forwarding. Known expiry clears the UI; early revocation takes up to the next five-second poll or focus check. Already delivered/in-flight bytes cannot be recalled.
- Local single-host filesystem and single-node MongoDB replica set are for the assessment. No host-loss durability, production backups, antivirus, global disk quotas, or distributed limiter is provided.
- PDF validation checks its signature and size, not full semantic validity or malware safety. CSV is UTF-8 text; column/row analysis is excluded. UTF-8 files with NUL bytes are rejected.
- Permission-filtered substring search is correct for the exercise dataset but can scan many authorized documents at scale. Large ACLs/group member arrays need a revised data model.
- The browser's management capabilities can remain visually stale until refresh/action; every server request still checks current role/group state. Strict cancellation of an already executing action at the precise moment of a role change is not promised.
- Idempotency results are retained for 24 hours; reuse after cleanup can create a new upload. Interrupted unverified receiving streams are cleaned, not assumed complete.
- Filesystem/database operations are not one atomic transaction. Journals and retries provide recovery under process interruptions; hardware-level write/power-loss durability is not guaranteed.
- This local Compose database has no authentication and is not exposed on a host port. Do not deploy it unchanged to a shared/untrusted network. Public demo credentials are not deployment secrets.
- Optional audit dashboard, CSV service, S3 emulator, registration/reset/SSO, user deletion, and ownership transfer are excluded by scope.
- Complete AI conversation export is a submission step through the chat client; it cannot be truthfully reconstructed from a decision summary.
- Automated browser coverage targets Chromium; broader browser and accessibility audits are future work.
- Downloaded Chromium could not launch on this Windows host (`spawn UNKNOWN`); installed Chrome completed the browser checks via `PLAYWRIGHT_CHANNEL=chrome`.
- After a transient public-preview revalidation failure, content is cleared conservatively; reload the page to retry a still-valid link.
- Some Zod dependency comments cause Rollup annotation warnings during the browser build. The build completes and removes the comments; source validation/tests remain enabled.
- The refactor has targeted keyboard/modal and responsive checks, not a complete WCAG audit or a measured load/performance benchmark. Shared client Zod validation adds browser code; the PDF renderer remains lazy-loaded.
- The patched memory-server tool's first MongoDB binary download stalled on this host. Final unit/API/browser verification uses a separate MongoDB 8.0.40 Docker replica set through the documented `TEST_MONGODB_URI` override. Default automatic binary download still requires working access to MongoDB's download service.
