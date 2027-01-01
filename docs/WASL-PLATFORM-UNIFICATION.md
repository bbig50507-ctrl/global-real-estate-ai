# WASL Unified Platform

## Canonical project

- Base repository: `global-real-estate-ai`
- Integration branch: `integration/wasl-global-platform`
- Source repository: `bookish-succotash`
- Source branch: `integration/wasl-dar-unified-platform`
- Product boundary: Dar is the customer-facing experience; WASL is the operations and administration surface.
- Primary data source: Supabase.

## Integration policy

Preserve both original repositories. Port only reviewed Dar/WASL, booking, automation, assistant, documentation, and Supabase assets into this branch. Do not merge the source repository as a raw directory replacement.

The production web path excludes Firebase as a parallel database, Jekyll deployment, payment-card test data, Stripe Terminal mobile experiments, secrets, and unrelated historical workflows.

## SQL reconciliation gate

Two different SQL designs were found and must not be executed together without a semantic review:

1. The customer SQL file defines `bookings`, `tasks`, `task_events`, and `task_results`, with worker task functions and five policies.
2. The Dar/WASL migration defines `profiles`, `properties`, and `bookings`, with booking guard functions and twelve policies.

The shared `bookings` name is a collision risk. Choose one canonical booking model, then create a new ordered migration that maps or replaces the other model. No SQL is applied automatically until the target Supabase project is authorized and the reconciliation is reviewed.

## Shared runtime configuration

Use environment variables only. Keep values out of Git history and client bundles.

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY` (server and Edge Functions only)
- `SUPABASE_JWKS_URL`
- `ANTHROPIC_API_KEY` (server only, if the assistant is enabled)
- `ANTHROPIC_MODEL`
- `STRIPE_SECRET_KEY` (server only, when payments are enabled)
- `STRIPE_WEBHOOK_SECRET` (server only, when webhooks are enabled)

## Shared work rules

- One writer owns the schema at a time.
- Financial amounts and booking state are calculated on the server.
- Webhooks are verified and idempotent.
- Sensitive operations require an auditable event and, where configured, human approval.
- Every migration is tested against a disposable or staging project before production.
- Build, security, and integration checks run from the canonical repository only.

## Next implementation gate

Reconcile the two SQL variants, confirm the Supabase project access, then port the Dar/WASL UI and backend modules into the base application. Keep the main branch unchanged until the integration branch passes build, security, booking, and end-to-end checks.
