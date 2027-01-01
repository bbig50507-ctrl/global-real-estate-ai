# WASL Shared Workspace Setup

This branch is the common working point for the unified Dar/WASL platform.

## Included

- React/Vite application base from `global-real-estate-ai`.
- Reviewed Dar/WASL booking and operations assets.
- Supabase schema work after reconciliation.
- Assistant and automation specifications as implementation references.
- A single canonical CI and integration path.

## Excluded from production merge

- Firebase parallel persistence.
- Jekyll and GitHub Pages deployment.
- Payment-card data or test card files.
- Secrets, tokens, API keys, and local environment files.
- Unrelated mobile Stripe Terminal experiments.
- Duplicate historical attachments and generated exports.

## Required validation

1. Run the application build and type checks.
2. Validate authentication, RLS, booking state transitions, and double-booking protection.
3. Validate webhook signature checks and idempotency before enabling payments.
4. Validate the assistant server route without exposing server-only keys.
5. Confirm the Supabase migration order in a non-production project.

The shared workspace is a preparation branch, not a production deployment.
