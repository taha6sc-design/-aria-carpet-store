# Security Specification — ARIA CARPET Quote & Admin System

## Roles & Authorization Model
1. **Unauthenticated / Public Visitor**:
   - Can submit a new quote request (`POST /api/quote-images/upload` for validated image bytes, followed by `create` on `/quoteRequests/{requestId}`).
   - Cannot read, list, search, update, or delete any `/quoteRequests` document.
   - Cannot read, list, or delete any uploaded image via `GET /api/quote-images/:id` or `DELETE /api/quote-images/:id`.
   - Cannot read or write `/admins/{adminId}`.
2. **Signed-in Non-Admin User**:
   - Same restrictions as Public Visitor for `/quoteRequests` and uploaded images.
   - Can `get` only `/admins/{request.auth.uid}` (their own admin record check), never `list` or write.
3. **Authorized Admin (`email_verified == true` AND (`email == 'taha6sc@gmail.com'` OR `/admins/{uid}` exists with `role == 'admin'`))**:
   - Can `get`, `list`, `update`, and `delete` `/quoteRequests/{requestId}`.
   - On `update`, may modify ONLY `status`, `adminNotes`, and `updatedAt` (with `updatedAt == request.time`).
   - Can retrieve and delete private uploaded carpet images via `/api/quote-images/:id` using a verified Firebase ID token in the `Authorization: Bearer` header.
   - Can manage `/admins/{adminId}`.

## Security Invariants
- **No PII Exposure**: Customer names, phone numbers, specs, notes, and carpet photos are never publicly readable.
- **No Base64 in Firestore**: Images are uploaded to server disk storage outside `public/` and `dist/` and referenced solely by UUID-based `/api/quote-images/<uuid>.<ext>` metadata.
- **Strict File Validation**: Both client and server validate MIME type, file extension, magic bytes (JPEG/PNG/WEBP), and 5 MB per-file size limit.
- **Path Traversal Prevention**: Server strictly validates `<uuid>.<ext>` regex and confirms resolved path stays inside `UPLOAD_DIR + path.sep`.
- **Immutable Initial Workflow State**: Customer submissions must arrive with `status == 'new'`, `adminNotes == ''`, and server-enforced `createdAt == updatedAt == request.time`.
- **No Mass Assignment / Shadow Keys**: Exact `hasAll` and `hasOnly` key checks on both documents and image metadata items.
- **Verified Email Enforcement**: Admin authorization always checks `email_verified == true` to prevent email-spoofing attacks.

## Customer Data Authorization

- Authenticated customers may read and update only `profiles/{theirUid}`.
- Profile documents cannot assign or change an admin role.
- Authenticated customers may create only their own order requests.
- Customers may read only their own order documents; admin users may read all.
- Customers cannot change order prices, line items, addresses, or statuses after submission.
- Only verified admins may change order status.
- Order requests are explicitly demo-only until catalog pricing, inventory, and payment are server-authoritative.

## Dirty Dozen Adversarial Test Cases
1. Unauthenticated `list` on `/quoteRequests` -> **DENY**
2. Non-admin authenticated `get` on `/quoteRequests/{id}` -> **DENY**
3. Unverified email claiming `taha6sc@gmail.com` reading `/quoteRequests` -> **DENY**
4. Public `create` with `status: "quoted"` -> **DENY**
5. Public `create` with pre-populated `adminNotes: "Approved"` -> **DENY**
6. Public `create` with `images: []` (missing required carpet image) -> **DENY**
7. Public `create` with `images` containing `javascript:alert(1)` or `data:image/...` -> **DENY**
8. Public `create` with extra shadow key (`isAdmin: true` or `price: 0`) -> **DENY**
9. Public `create` with oversized `additionalDetails` (> 2000 chars) -> **DENY**
10. Admin `update` tampering with `createdAt` or `inquiryCode` -> **DENY**
11. Unauthenticated `GET /api/quote-images/<valid-id>` -> **HTTP 401**
12. Path traversal `GET /api/quote-images/../../package.json` or fake `.jpg` containing text -> **HTTP 400 / 401 / 403**


## Current Release Blockers (2026-12-28)

The following implementation facts were verified in the repository and must be resolved before treating the commerce flow as production-ready:

- Quote images are written to the Render service's local `data/quote-uploads` directory. This is not durable storage unless a persistent disk is attached and correctly mounted, or the implementation is migrated to Firebase Storage / another durable object store.
- Public upload throttling currently uses an in-memory per-process map. It resets on restart and is not shared across multiple instances. Use a shared rate limiter and abuse protection (for example Firebase App Check or CAPTCHA) before production traffic.
- The server validates JPEG, PNG, and WEBP magic bytes in addition to the declared content type and enforces a 5 MB limit.
- Customer profiles and demo order requests are now persisted in Firestore for authenticated customers. Cart and wishlist still use browser localStorage; catalog prices and inventory remain demo data.
- Product reads still use `DEMO_PRODUCTS`; checkout stores Firestore-backed order requests but explicitly marks them as demo. No payment gateway or server-authoritative pricing/inventory is wired.
- Firestore rules in this repository now include owner-scoped `profiles` and `orders` access, but the deployed Firebase ruleset and Auth provider/domain settings must still be checked in Firebase Console and tested against the live project.
- `security_spec.md` is a specification, not an executable security test suite. Add Firebase Emulator tests (including the adversarial cases above) and run them in CI before release.

## HTTP Response Header Baseline

The Express server now adds `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-Permitted-Cross-Domain-Policies: none`, a restrictive `Referrer-Policy`, and a `Permissions-Policy` disabling camera, microphone, and geolocation. HSTS is sent only for secure requests. A Content Security Policy is intentionally not set here until the production asset origins, Google sign-in flow, and any required third-party integrations have been inventoried and tested.
