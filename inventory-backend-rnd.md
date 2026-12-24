# Inventory Management Backend — R&D Plan

> Scope: Go REST API for an inventory dashboard (single warehouse). The Svelte frontend comes later, after the API is stable.

## 1. Goals and Non-Goals

**Goals**

- A clean, well-structured Go REST API that a dashboard template can consume
- Correct stock handling (no negative stock, no race conditions, full audit trail)
- Performs well on large datasets (hundreds of thousands to millions of rows)
- Documented with OpenAPI so the frontend can generate a typed client

**Non-goals (v1)**

- Multi-warehouse support (single warehouse only)
- Purchase orders / sales orders
- Barcode scanning, file uploads, notifications
- Frontend work

## 2. Key Decisions

| Concern     | Decision                           | Reason                                                |
| ----------- | ---------------------------------- | ----------------------------------------------------- |
| Language    | Go (1.22+)                         | Learning goal, strong stdlib                          |
| Router      | `chi`                              | Lightweight, idiomatic, composable middleware         |
| Database    | PostgreSQL                         | Constraints, transactions, row locking, good indexing |
| Driver      | `pgx` + `pgxpool`                  | Fastest Postgres driver for Go, native types          |
| Data access | `sqlc` (recommended)               | See section 3                                         |
| Migrations  | `goose`                            | Plain SQL files, simple CLI                           |
| Auth        | JWT access token + role middleware | Works well with a separate SPA                        |
| Validation  | `go-playground/validator`          | Standard, tag-based                                   |
| Config      | Environment variables              | Docker and VPS friendly                               |
| API docs    | OpenAPI 3 (`api/openapi.yaml`)     | Frontend client generation                            |
| Infra       | Docker Compose (API + Postgres)    | Reproducible local setup                              |

## 3. sqlc vs GORM for Large Data

**Recommendation: sqlc.**

Handling large data is mostly about the queries and indexes, not the ORM. But the data layer decides how much control you have over them.

|                                                    | sqlc                                                     | GORM                                                  |
| -------------------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------- |
| Runtime overhead                                   | Almost none (generates plain `pgx` calls, no reflection) | Reflection and extra allocations per query            |
| Query control                                      | Full: you write the exact SQL                            | Abstracted; the generated SQL is sometimes surprising |
| Tuning (joins, `EXPLAIN`, CTEs, keyset pagination) | Direct                                                   | Needs `Raw()` or workarounds                          |
| Common pitfalls                                    | You write more SQL by hand                               | N+1 from `Preload`, `SELECT *`, accidental full scans |
| Bulk operations                                    | `COPY`, batch, and `unnest` are easy                     | Possible, but less natural                            |
| Type safety                                        | Compile-time checked against your schema                 | Runtime errors for wrong fields or queries            |
| Speed to start                                     | Slower (write SQL + codegen)                             | Faster for simple CRUD                                |

GORM can handle large datasets if used carefully, but sqlc makes the fast path the default one, and for stock logic (row locks, transactions, aggregates) you want exact SQL anyway.

**What actually keeps it fast at scale (regardless of tool):**

1. **Right indexes**: composite indexes matching your filters and sorts.
2. **Keyset (cursor) pagination** for big lists instead of `OFFSET`, which gets slower the deeper you page.
3. **Avoid `COUNT(*)` on every request**: make totals optional, or use an estimate for huge tables.
4. **Trigram index (`pg_trgm`)** for `ILIKE '%search%'` on name and SKU.
5. **Select only needed columns**; never return unbounded lists.
6. **Connection pool tuning** via `pgxpool`.
7. **Benchmark with realistic data**, not 20 rows (see Phase 4).

## 4. Domain Model (Single Warehouse)

| Table             | Key columns                                                                                                   |
| ----------------- | ------------------------------------------------------------------------------------------------------------- |
| `users`           | id, name, email (unique), password_hash, role (`admin`/`staff`), created_at                                   |
| `categories`      | id, name (unique), description                                                                                |
| `suppliers`       | id, name, contact fields                                                                                      |
| `products`        | id, sku, name, category_id, supplier_id, price, stock_quantity, min_stock, created_at, updated_at, deleted_at |
| `stock_movements` | id, product_id, type (`in`/`out`/`adjustment`), quantity, reason, created_by, created_at                      |

**Rules**

- `sku` is unique among non-deleted products (partial unique index on `deleted_at IS NULL`).
- `stock_quantity` has a `CHECK (stock_quantity >= 0)` constraint.
- `stock_quantity` is **never edited through product CRUD**. It only changes by inserting a `stock_movements` row inside a transaction that locks the product (`SELECT ... FOR UPDATE`).
- `stock_movements` is append-only (no update or delete endpoints).
- Products are soft-deleted; movement history stays intact.

## 5. Project Structure

```
inventory-api/
├── cmd/api/main.go
├── internal/
│   ├── config/
│   ├── database/        # pgxpool setup, sqlc generated code
│   ├── handler/         # HTTP layer (parse, validate, respond)
│   ├── service/         # business logic (stock rules live here)
│   ├── repository/      # wraps sqlc queries
│   ├── middleware/      # auth, role guard, logging, CORS, recovery
│   └── dto/             # request/response types
├── db/
│   ├── migrations/
│   ├── queries/         # .sql files for sqlc
│   └── seed/            # large-dataset seeder for benchmarks
├── api/openapi.yaml
├── docker-compose.yml
├── Makefile
├── sqlc.yaml
└── .env.example
```

## 6. API Surface (v1)

```
POST   /api/v1/auth/login
GET    /api/v1/auth/me

GET/POST/PUT/DELETE  /api/v1/categories
GET/POST/PUT/DELETE  /api/v1/suppliers
GET/POST/PUT/DELETE  /api/v1/products
         ?search&category_id&supplier_id&low_stock=true&sort&limit&cursor|page

POST   /api/v1/products/{id}/movements
GET    /api/v1/products/{id}/movements
GET    /api/v1/movements            ?product_id&type&from&to&limit&cursor

GET    /api/v1/dashboard/summary
GET    /health
```

**Roles**

- `admin`: everything, including user, product, category, and supplier management
- `staff`: read everything, create stock movements

**Conventions**

- Base path `/api/v1`
- Consistent success and error envelope (decided in Phase 1)
- List responses include pagination metadata
- Validation errors return field-level details

---

## Pre-Phase — Tooling Setup (Antislop Code)

**Goal:** Install the `antislop-code` skill so AI-written code comments stay useful (explain intent, constraints, and trade-offs) instead of restating the obvious.

- [x] Check Node.js is 20.12 or later (`node -v`) - Node.js v22.12.0 is installed
- [x] Create the empty project folder (`inventory-api/`) and `git init`
- [x] The installer step was already satisfied: `antislop-code` and the core skill are present in the project
- [x] Verify the skill landed in `.agents/skills/` (and `.claude/skills/` if you use Claude Code)
- [x] `antislop-code` is meant to be read together with the antislop core rules; check whether the core skill is also installed, and add it if not (the interactive installer `npx antislop-ai` lets you pick skills)
- [ ] Decide whether to commit the installed skill files to the repo

**Done when:** the skill files exist in the project and the agent you use loads them.

---

## Phase 0 — Research and Setup Decisions

**Goal:** Lock the decisions so implementation does not stall.

- [x] Confirm data access choice (sqlc vs GORM)
- [x] Confirm pagination strategy (page/offset for small lists, keyset for movements and products)
- [x] Define the response and error envelope format
- [x] Define the error codes list (e.g. `VALIDATION_ERROR`, `NOT_FOUND`, `INSUFFICIENT_STOCK`, `UNAUTHORIZED`, `FORBIDDEN`)
- [x] Decide ID type (bigint identity vs UUID)
- [x] Decide money type (`NUMERIC(12,2)` or integer minor units)
- [x] Decide JWT strategy (access token only, or access + refresh)
- [x] Draft the ERD

### Recorded decisions

- Data access: `sqlc` with `pgx/v5` and PostgreSQL.
- Pagination: keyset for products and movements; offset pagination is not used for v1 lists.
- Success envelope: `{"data": ..., "meta": ...}`. List metadata is `{"next_cursor": "..."}` and omits unavailable totals.
- Error envelope: `{"error":{"code":"...","message":"...","details":null}}`.
- Error codes: `VALIDATION_ERROR`, `NOT_FOUND`, `CONFLICT`, `INSUFFICIENT_STOCK`, `UNAUTHORIZED`, `FORBIDDEN`, `INTERNAL_ERROR`.
- IDs: PostgreSQL `BIGSERIAL`/`BIGINT`.
- Money: `NUMERIC(12,2)`.
- JWT: access token only for v1; short-lived bearer token in the `Authorization` header.
- Adjustment semantics: signed quantity delta. Positive adds stock and negative removes stock.
- ERD: `users 1-* stock_movements *-1 products *-1 categories`; `suppliers 1-* products`.

**Deliverable:** decisions recorded in this document.

## Phase 1 — Foundation

**Goal:** A running API skeleton connected to Postgres.

- [x] Init Go module and the folder structure above
- [x] Docker Compose with Postgres (and an optional API service)
- [x] `.env.example` and a config loader with validation
- [x] `pgxpool` connection setup with a startup ping
- [x] Set up `goose` and the migration commands in the Makefile
- [x] Set up `sqlc` (`sqlc.yaml`) and verify codegen with a trivial query
- [x] chi router with middleware: request ID, logger, panic recovery, CORS
- [x] Standard JSON response and error helpers
- [x] `GET /health` (including a DB check)
- [x] Graceful shutdownc
- [x] Makefile targets: `run`, `migrate-up`, `migrate-down`, `sqlc`, `test`

**Done when:** `docker compose up` + `make run` serves `/health` successfully.

## Phase 2 — Auth and RBAC

**Goal:** Secure the API and enforce roles.

- [x] Migration: `users` table
- [x] Password hashing (bcrypt or argon2id)
- [x] `POST /auth/login` returning a JWT
- [x] JWT auth middleware (parse, verify, put the user in context)
- [x] Role guard middleware (`RequireRole("admin")`)
- [x] `GET /auth/me`
- [x] Seed command to create the first admin
- [x] Basic login rate limiting
- [x] Tests: login success and failure, expired token, forbidden role

**Done when:** protected routes reject missing or invalid tokens and wrong roles.

## Phase 3 — Master Data (Categories and Suppliers)

**Goal:** Establish the handler → service → repository pattern on simple CRUD.

- [x] Migrations: `categories`, `suppliers`
- [x] sqlc queries for both
- [x] Repository, service, and handler for categories
- [x] Repository, service, and handler for suppliers
- [x] Request validation and field-level error responses
- [x] Block deleting a category or supplier that still has products (return 409; enforced by product foreign keys when added in Phase 4)
- [x] Role rules: admin writes, staff reads
- [x] Tests for the service layer

**Done when:** both resources have full CRUD with consistent responses. Use these as the template for later modules.

## Phase 4 — Products and Large-Data Performance

**Goal:** Product CRUD that stays fast with a large dataset.

- [x] Migration: `products` with constraints, the partial unique index on SKU, and the `CHECK (stock_quantity >= 0)`
- [x] Indexes: category_id, supplier_id, `(deleted_at, created_at)`, low-stock lookup
- [x] Enable `pg_trgm` and add trigram indexes on name, SKU, and combined product search
- [x] CRUD endpoints with soft delete
- [x] List endpoint with search, filters, sort (allowlist of sortable columns), and pagination
- [x] Implement keyset pagination for the list
- [x] Make the total count optional or approximate
- [x] Write a seeder to generate **1M products** (and later 5M movements)
- [x] Run `EXPLAIN (ANALYZE, BUFFERS)` on the main list queries and tune indexes
- [x] Record benchmark results (p95 latency for list, search, and filter) in `apps/api/docs/benchmarks.md`
- [x] Reject direct edits of `stock_quantity` in create and update payloads

**Done when:** list and search queries stay under an agreed latency target (for example under 100 ms) on the seeded dataset.

## Phase 5 — Stock Movements (Core Logic)

**Goal:** Correct, concurrency-safe stock changes.

- [x] Migration: `stock_movements`, with indexes on `(product_id, created_at)` and `created_at`
- [x] Service method for creating a movement inside one DB transaction:
  1. Lock the product row (`SELECT ... FOR UPDATE`)
  2. Validate (the quantity is positive; an `out` does not exceed stock)
  3. Insert the movement
  4. Update `stock_quantity`
  5. Commit
- [x] Return `INSUFFICIENT_STOCK` (409 or 422) when an `out` exceeds stock
- [x] Define the `adjustment` semantics (signed delta, or set-to-value with a computed delta) and document it
- [x] `POST /products/{id}/movements`
- [x] `GET /products/{id}/movements` and global `GET /movements` with filters and keyset pagination
- [x] Record `created_by` from the JWT user
- [x] **Concurrency test:** fire many parallel `out` requests at one product and verify stock never goes below 0 and the sum of movements equals the final stock
- [x] Add a reconciliation query that checks `stock_quantity` against the sum of movements

**Done when:** the concurrency test passes consistently and the ledger always reconciles.

**Implementation notes:** movement quantities are signed deltas; `in` and `out` requests use positive magnitudes, while `adjustment` requests use a signed nonzero delta. The migration backfills existing nonzero balances as opening adjustments. Run the PostgreSQL-backed concurrent API test with `INVENTORY_TEST_DATABASE_URL` set, and run `make reconcile-stock` to check the ledger.

## Phase 6 — Dashboard Summary

**Goal:** Data for the dashboard overview page.

- [x] `GET /dashboard/summary`: total products, total stock units, low-stock count, total inventory value
- [x] Recent movements (last N)
- [x] Movement counts per day for the last 7 or 30 days (chart data)
- [x] Top low-stock products
- [x] Check performance on the large dataset; add a short cache or a materialized view if needed

**Implementation notes:** `GET /api/v1/dashboard/summary` accepts `days=7` or `days=30`, defaults to 7, and requires authentication. The response includes up to 10 recent user-created movements and 10 low-stock products. Each range is cached in-process for 15 seconds. The dashboard query and local benchmark results are in `apps/api/docs/dashboard-benchmarks.md`. The local PostgreSQL integration test requires `INVENTORY_TEST_DATABASE_URL`.

**Done when:** the endpoint responds fast on the seeded dataset and returns data ready for charts.

## Phase 7 — Testing, Documentation, and Hardening

**Goal:** Make the API reliable and ready for a frontend.

- [x] Unit tests for the services (stock rules, auth)
- [x] Integration tests against a real Postgres (testcontainers or a Docker test DB)
- [x] Write `api/openapi.yaml` covering all endpoints, schemas, and error responses
- [x] Verify the spec against the real behavior
- [x] Configure CORS properly for the future frontend origin
- [x] Add request body size limits and timeouts
- [x] Structured logging (`slog`) with request IDs
- [x] Review the error responses so none leaks internal details
- [x] README: setup, env vars, commands, API overview

**Implementation notes:** Unit tests cover stock and authentication rules. PostgreSQL integration tests use `INVENTORY_TEST_DATABASE_URL`; they were present from earlier phases but were not rerun here because Docker was unavailable. `api/openapi.yaml` describes the router's 13 paths and 23 operations. CORS allows one validated origin (`http://localhost:5173` by default), request bodies are capped at 1 MiB, and the server applies read, write, idle, and shutdown timeouts. Request logs include validated request IDs, and error responses avoid returning internal details.

**Done when:** a new developer can clone, run, and test the project from the README, and the frontend can generate a client from the OpenAPI spec.

## Phase 8a — Minimal Deploy (Do Now, before frontend work)

**Goal:** The API is live on the VPS behind HTTPS. This phase does not decide how the image reaches the server; that is Phase 8b.

The VPS already runs a shared Postgres, a shared Docker network, Caddy, and Cloudflare, so this phase plugs into them instead of creating new ones.

- [x] Multi-stage Dockerfile (Go build stage, small runtime image, non-root user)
- [x] `.dockerignore`
- [x] Production Compose file for the **API only**: it joins the existing shared Docker network and has no Postgres container of its own
- [x] No published host port for the API; Caddy reaches it by container name over the shared network
- [ ] On the shared Postgres: create an `inventory` database and a dedicated user, and grant that user privileges on the `public` schema (Postgres 15+ no longer grants `CREATE` by default)
- [ ] Production `.env` lives on the VPS only (JWT secret, DB URL, CORS origin); never in the image or the repo
- [ ] Add an API subdomain block to the Caddyfile and a DNS record for it (Cloudflare proxied)
- [ ] Set the CORS origin to the future frontend domain
- [x] Run migrations as a one-shot step before the new API container starts
- [ ] Run the first-admin seed
- [ ] `/health` reachable through the domain, plus a Compose `healthcheck`
- [ ] Backup: scheduled `pg_dump` of the `inventory` database; test one restore

**Implementation notes:** Added a multi-stage non-root image, `.dockerignore`, and an API-only production Compose file that joins `shared-net`, waits for a one-shot Goose migration, exposes no host port, and healthchecks `/health`. Added optional first-admin seeding plus backup and isolated restore-check scripts. Local Docker smoke tests passed with a disposable PostgreSQL 16 database, including migration ordering, health, admin seed, login, and backup/restore. The live VPS steps remain pending: create the production role/database and `.env`, add/reload the Caddy site, verify the proxied domain, set the eventual frontend CORS origin, and schedule backups. The deployment runbook is in `apps/api/README.md`; remote access is deferred until an SSH target is configured.

**Done when:** `https://<api-subdomain>/health` returns OK, login works against the live API, and a restore from backup has been tested once.

## Phase 8b — Image Delivery (Optional: Choose One Path)

**Goal:** Pick how the built image gets onto the VPS. Phase 8a works with any of these.

| Path                                                           | How                                                                  | Good for                                                      | Watch out for                                                                   |
| -------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| **1. Local build, push to registry, pull on VPS** (your usual) | `docker build` locally, push to Docker Hub, `docker pull` on the VPS | Keeps the VPS free of builds; versioned images; easy rollback | Needs registry login on the VPS; CPU architecture mismatch                      |
| **2. Local build, direct transfer**                            | `docker save \| gzip \| ssh vps 'gunzip \| docker load'`             | No registry needed                                            | Slower for big images; no central tag history                                   |
| **3. Build on the VPS**                                        | `git pull` + `docker compose up --build -d`                          | Simplest                                                      | Not recommended here: the VPS has limited RAM and builds have starved it before |

**Path 1 tasks (local build, push to registry)**

- [ ] Check the CPU architecture of the local machine and the VPS (`uname -m`). If they differ (for example an ARM laptop and an amd64 VPS), build with `docker buildx build --platform linux/amd64`
- [ ] Tag images with a version (git short SHA or semver), not only `latest`
- [ ] Decide public or private repository on Docker Hub (check the private repo limit on your plan); if private, run `docker login` on the VPS with a read-only access token
- [ ] Compose file reads the image tag from an env var, so a deploy is "change the tag, then `up -d`"
- [ ] Write a `make deploy` target: build, push, SSH, pull, `up -d`, run migrations, check `/health`
- [ ] Keep the previous image tag on the VPS so you can roll back
- [ ] Document the rollback steps in the README

**Path 2 tasks (direct transfer)**

- [ ] Same architecture check and version tags as Path 1
- [ ] Write the `save | ssh | load` command as a `make deploy-direct` target
- [ ] Prune old images on the VPS so the disk does not fill up

**Path 3 tasks (build on the VPS)**

- [ ] Add a deploy key on the VPS for `git pull`
- [ ] Watch memory during the build and stop using this path if it pins the VPS

**Done when:** one command takes a code change from your machine to the running container, and rolling back to the previous tag works.

## Phase 8c — CI and Hardening (Later, after the frontend exists)

**Goal:** Automate and tighten what 8a and 8b set up.

- [ ] GitHub Actions: run tests on push
- [ ] GitHub Actions: build and push the image from GitHub's runners, then deploy over SSH
- [ ] Store the registry token and SSH key as GitHub secrets
- [ ] Restrict ufw to accept 80/443 only from Cloudflare IP ranges (avoid toggling ufw off and on casually, since that can break Docker's iptables rules)
- [ ] Off-server backup copy of the database dumps
- [ ] Basic monitoring and log rotation

## Phase 9 — Frontend Handoff

**Goal:** Prepare to start the Svelte dashboard.

**Decision:** The frontend lives in its own folder and repo (`inventory-web`), separate from this backend repo. The OpenAPI spec is the only contract between them.

- [ ] Create the `inventory-web` repo and local folder
- [ ] Copy or fetch `api/openapi.yaml` from the backend repo as the source for the typed client (decide: copy per release, or fetch from the deployed API)
- [ ] Freeze v1 of the API contract
- [ ] Generate a typed TS client from the OpenAPI spec
- [ ] Pick the dashboard template (check Svelte 5 support and the last commit date)
- [ ] Map each template page to the API endpoints (login, products table, movements, dashboard)

---

## Risks and Notes

| Risk                                              | Mitigation                                                   |
| ------------------------------------------------- | ------------------------------------------------------------ |
| Stock goes inconsistent under concurrent requests | Transactions + row locks + a DB `CHECK` + a concurrency test |
| Slow lists with large data                        | Keyset pagination, proper indexes, benchmark early (Phase 4) |
| Scope creep (warehouses, orders)                  | Single warehouse for v1; extras go on a later list           |
| sqlc learning curve                               | Start with simple queries in Phase 3 before the complex ones |
| Frontend needs change the API                     | Freeze the contract only after Phase 7                       |

## Future Ideas (Out of Scope)

- Multi-warehouse and stock transfers
- Purchase orders and sales orders
- Batch/lot and expiry tracking
- CSV import and export
- Audit log for all entity changes
- Notifications for low stock
