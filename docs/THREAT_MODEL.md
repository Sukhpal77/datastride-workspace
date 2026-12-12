# Threat model

1. Guessed document/version IDs are scoped to current permissions; list counts and restricted trash DTOs must not reveal private documents.
2. Forged/stale roles or grants are defeated by current server-side role/group reads and a centralized role-capped action policy.
3. Traversal, header injection, and spoofed files are constrained by generated keys, safe filenames, byte limits, UTF-8/PDF checks, and private storage.
4. Uploaded script content is rendered as escaped text or isolated PDF canvases, with restrictive headers and no raw HTML preview.
5. CSRF, stolen client-readable credentials, and login abuse are reduced by origin/CSRF checks, HttpOnly/SameSite cookies, token hashing, password hashing, and rate limits.
6. Bearer-link leaks are limited by high entropy, hashed storage, expiry/revocation, no-store/no-referrer, and token-free logs; deliberate forwarding remains possible.
7. Concurrent writes and interrupted cleanup use transactional metadata, unique version keys, durable journals, lifecycle fencing, leases, and recovery tests.
8. Host compromise, malware scanning, global storage quotas, and preventing screenshots/saved bytes are outside this local exercise; production needs separate controls.
