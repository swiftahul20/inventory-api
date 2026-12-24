# Phase 0 Decisions

- Data access: `sqlc` with `pgx/v5` and PostgreSQL.
- Pagination: keyset pagination for products and movements.
- Success envelope: `{"data": ..., "meta": ...}`.
- Error envelope: `{"error":{"code":"...","message":"...","details":null}}`.
- Error codes: `VALIDATION_ERROR`, `NOT_FOUND`, `CONFLICT`, `INSUFFICIENT_STOCK`, `UNAUTHORIZED`, `FORBIDDEN`, `INTERNAL_ERROR`.
- IDs: PostgreSQL `BIGSERIAL`/`BIGINT`.
- Money: `NUMERIC(12,2)`.
- JWT: short-lived access tokens only for v1.
- Stock adjustments: signed quantity delta.
