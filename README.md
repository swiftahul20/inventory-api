# Inventory API

A Go REST API for product catalog data, authentication, and concurrency-safe stock tracking. PostgreSQL stores the catalog and append-only stock movement ledger.

## Requirements

- Go version from `go.mod`
- Docker Compose for the local PostgreSQL database
- `make` for the convenience targets
- `sqlc` only when regenerating database accessors

## Local setup

From this directory, copy `.env.example` to `.env`. Set a private `JWT_SECRET` and an admin password before using the API. Keep `.env` local; Git ignores it.

Start PostgreSQL and apply migrations:

```powershell
docker compose up -d postgres
$env:DATABASE_URL = "postgres://inventory:inventory@localhost:5432/inventory?sslmode=disable"
make migrate-up
```

Set the seed administrator credentials in `.env`, then create the administrator:

```powershell
go run ./cmd/seed-admin
```

Start the API:

```powershell
go run ./cmd/api
```

The server listens on `http://localhost:8080`. `GET /health` checks the database connection.

## Configuration

The API reads these variables from the process environment or `.env`:

| Variable | Required | Default | Description |
|---|---:|---|---|
| `APP_ENV` | No | `development` | Application environment label |
| `HTTP_PORT` | No | `8080` | HTTP listen port |
| `DATABASE_URL` | Yes | None | PostgreSQL connection URL |
| `JWT_SECRET` | Yes | None | Secret used to sign access tokens; use a private value outside local development |
| `JWT_EXPIRATION` | No | `15m` | Access token lifetime as a Go duration |
| `CORS_ALLOWED_ORIGIN` | No | `http://localhost:5173` | One exact frontend origin, including scheme and port, with no path |
| `SEED_ADMIN_NAME` | No | `Inventory Admin` | Name used by the admin seed command |
| `SEED_ADMIN_EMAIL` | No | `admin@example.com` | Email used by the admin seed command |
| `SEED_ADMIN_PASSWORD` | Required by seed command | None | Password for the initial admin |

CORS allows the configured origin only. Bearer tokens use the `Authorization` header; cross-origin cookies are not enabled. Set `CORS_ALLOWED_ORIGIN` to the frontend's exact origin when deploying.

## Commands

| Command | Purpose |
|---|---|
| `make run` | Start the API |
| `make migrate-up` | Apply database migrations (`DATABASE_URL` must be set in the shell) |
| `make migrate-down` | Roll back one migration |
| `make sqlc` | Regenerate typed database accessors |
| `make test` | Run Go tests |
| `make seed-admin` | Create the initial administrator |
| `make seed-products` | Insert benchmark products; defaults to one million rows |
| `make reconcile-stock` | Compare product stock with the movement ledger |

Set `DATABASE_URL` in the shell before using the migration Make targets. The API and seed commands also load `.env`.

The PostgreSQL integration tests use `INVENTORY_TEST_DATABASE_URL`. Point it at a migrated test database, not a production database. Without this variable, database integration tests skip; unit tests still run.

```powershell
$env:INVENTORY_TEST_DATABASE_URL = "postgres://inventory:inventory@localhost:5432/inventory?sslmode=disable"
go test ./...
go vet ./...
```

The integration tests create and remove uniquely named test records. `TestConcurrentOutflowRequestsKeepLedgerReconciled` submits parallel movement API requests and checks the final stock against the ledger. `TestDashboardSummaryEndpoint` exercises the dashboard response and supported chart ranges.

## API overview

All versioned routes use `/api/v1`. Successful responses wrap their payload in `data`; paginated endpoints also return `meta.next_cursor`. Errors use an `error` object with a stable code and message. Protected routes use `Authorization: Bearer <token>`.

| Route | Access | Purpose |
|---|---|---|
| `GET /health` | Public | API and database health |
| `GET /api/v1/` | Public | API name and version |
| `POST /api/v1/auth/login` | Public | Exchange credentials for a JWT |
| `GET /api/v1/auth/me` | Authenticated | Read the current user |
| `/api/v1/categories` | Authenticated; writes admin-only | List and manage categories |
| `/api/v1/suppliers` | Authenticated; writes admin-only | List and manage suppliers |
| `/api/v1/products` | Authenticated; writes admin-only | Search and manage active products |
| `POST /api/v1/products/{id}/movements` | Admin or staff | Record incoming, outgoing, or adjustment stock |
| `GET /api/v1/products/{id}/movements` | Authenticated | List movement history for a product |
| `GET /api/v1/movements` | Authenticated | List movements across products |
| `GET /api/v1/dashboard/summary` | Authenticated | Read inventory totals and chart data |

The OpenAPI 3.1 contract is at [`api/openapi.yaml`](api/openapi.yaml). JSON request and response examples are in [`docs/api-documentation.md`](docs/api-documentation.md).

## Runtime limits and logs

The API rejects request bodies larger than 1 MiB. The HTTP server sets read-header, read, write, idle, and graceful-shutdown timeouts. Structured JSON logs include the request ID returned in the `X-Request-ID` response header. Internal failures are logged server-side; API error responses do not include database or implementation details.
