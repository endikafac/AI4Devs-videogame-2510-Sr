# ADR 0005: Common core platform for all products

Status: proposed. Date: 2026-12-19. Related: ADR 0001 (federate Jakin-mina), ADR 0003 (popup bridge), `docs/backend-opensource.md`, `docs/core-platform.md`.

## Context
Three products (Games Hub, Jakin-mina, PolyGo) need accounts, family management for minors, per-user history and the same security level. Games Hub uses Firebase with a client-side child PIN check. Jakin-mina has no accounts. PolyGo already uses Neon (Postgres, Better Auth, RLS). Putting everything into Games Hub would make it unmanageable.

## Decision
Build one common core (Postgres on Neon with RLS, Better Auth, server-side child login, append-only attempt log) and keep each product as a thin app with its own schema and content. Guardian registers minors, maximum 3 per guardian, more by manual request. Zero cost for now.

## Consequences
- Games Hub moves its identity from Firebase to the core in phases; Firebase stays until the migration is verified.
- ADR 0001 stays valid (Jakin-mina keeps its own site), but its sync moves from the popup bridge to the common login once a single origin exists.
- The 0.5 GB Neon limit forces content outside the database.
- Security depends on automated tests and human review of protected paths, not on trusting generated code.
- Open risks are listed at the end of `docs/core-platform.md`.
