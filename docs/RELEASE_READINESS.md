# ARIA CARPET — Release Readiness
Updated: 2026-12-28

## Work completed in this branch
- Added baseline HTTP response security headers in `server.ts`.
- HSTS is emitted only when the request is secure.
- Documented verified production blockers and the intentional CSP deferral in `security_spec.md`.

## Verified current state
- The repository contains server-side magic-byte validation for JPEG, PNG, and WEBP uploads, plus a 5 MB limit and path confinement.
- Quote uploads are stored under the service-local `data/quote-uploads` directory.
- The upload rate limiter is process-local and in-memory.
- Product catalog reads still use `DEMO_PRODUCTS`.
- Customer profiles and demo order requests are now persisted in Firestore for authenticated customers. Cart and wishlist remain browser-local; catalog prices and inventory are still demo data.
- Checkout creates a Firestore-backed order request and explicitly marks it as demo.
- Firestore rules in the repository now include owner-scoped `profiles` and `orders` rules, but these rules have not yet been deployed or tested against the live Firebase project.
- No executable Firebase Rules test suite was found in the inspected package scripts/dependencies.

## Required before production launch
1. Configure durable private image storage (Firebase Storage or an explicitly mounted persistent disk), then migrate existing references and verify admin-only retrieval/deletion.
2. Replace the in-memory upload limiter with a shared abuse-control mechanism; configure App Check or an equivalent challenge.
3. Add Firebase Emulator tests for Firestore rules and backend authorization; run them in CI.
4. Verify Firebase Authentication providers, authorized domains, deployed Firestore rules, and Storage rules in the Firebase project.
5. Replace demo product data with a managed, validated catalog and server-authoritative stock/pricing.
6. Verify the new Firestore-backed profile and order-request flow after deploying the rules; then persist carts/wishlists as appropriate and enforce ownership/admin access with automated rules tests.
7. Select and configure a payment provider, then implement checkout-session creation on a trusted backend, merchant onboarding, secret storage, signed webhook verification, idempotency, refunds, and payment-state reconciliation.
8. Add order notifications, fulfillment/shipping workflow, and customer order tracking against persisted order records.
9. Configure backups/retention, monitoring/alerts, privacy/terms/returns policies, and production domain/TLS.
10. Run end-to-end tests on desktop and mobile, accessibility checks, security review, and a production smoke test.

## External configuration / owner input required
- Firebase Console access to verify and deploy Auth, Firestore, and Storage configuration.
- Payment provider choice and merchant credentials. Never commit payment secrets to Git.
- Business decisions: final product catalog, prices/currency, shipping regions/cost rules, return policy, and notification channels.
- Render persistent storage or external object-storage credentials if Firebase Storage is not selected.

## Customer persistence implementation in this branch

- Signed-in customers load and save `profiles/{uid}` documents in Firestore. The profile role is not client-writable.
- Checkout requires Google sign-in before creating an order request.
- Order requests are stored in `orders/{orderId}`, linked to the authenticated UID. Customers can read only their own orders; only admins can update status.
- Orders remain explicitly marked `isDemo: true` because catalog prices and inventory are still demonstration data. This is not a paid order workflow.
- `firebase.json` and `.firebaserc` were added so the repository points Firebase CLI at the correct project and rules file. Deploying the rules still requires an authorized Firebase CLI/Console action.

## Activating customer persistence

After the PR is reviewed and merged, publish the repository's `firestore.rules` to the Firebase project `ariacarpet-a0dbc-c19db`. In Firebase Console, open Firestore Database → Rules, replace the editor contents with the repository file, and click Publish. Then test with two separate Google accounts: each account must save/read its own profile and orders, and must be denied access to the other account's records. Do not enable checkout publicly until this test passes.

The repository now includes a GitHub Actions workflow that runs the Bun production build and TypeScript check on pull requests. Firebase Emulator rule tests and payment integration remain separate release gates.

## Release gate
Do not represent checkout as accepting real payments or orders until the server-side order and payment workflow is implemented and verified. Do not merge this branch or deploy it to production until the branch build, type-check, tests, and preview smoke tests pass.
