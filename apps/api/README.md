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

## Production deployment

The monorepo stores the production Compose file at `deploy/docker-compose.prod.yml`. It runs the API, a one-shot migration job, and an optional first-admin seed job. It does not create PostgreSQL, publish an API host port, or create a Docker network. The VPS must already have the shared PostgreSQL service, the external Docker network, and Caddy attached to that network.

For the full image release and VPS deployment steps, see the [VPS deployment guide](docs/vps-deployment.md).

### Prepare PostgreSQL

On the VPS, connect to the shared PostgreSQL instance as its administrator and create a dedicated application role and database. `\password` prompts for the role password without putting it in the SQL command:

```sql
CREATE ROLE inventory_app LOGIN;
\password inventory_app
CREATE DATABASE inventory OWNER inventory_app;
\connect inventory
GRANT CONNECT ON DATABASE inventory TO inventory_app;
GRANT USAGE, CREATE ON SCHEMA public TO inventory_app;
```

The `CREATE` grant lets the migration job create tables in `public`, including on PostgreSQL 15 and later. Use the same role for migrations and API connections.

### Configure the VPS

Create `.env` in the deployment directory on the VPS only. Set the database host to the shared PostgreSQL service's address on the shared Docker network. URL-encode special characters in the database password.

```dotenv
APP_ENV=production
HTTP_PORT=8080
DATABASE_URL=postgres://inventory_app:<url-encoded-password>@shared-postgres:5432/inventory?sslmode=disable
JWT_SECRET=<private-random-secret>
JWT_EXPIRATION=15m
CORS_ALLOWED_ORIGIN=https://warehouse.miftahulhabib.my.id
SHARED_DOCKER_NETWORK=shared-net
INVENTORY_API_IMAGE=<image-name-and-tag>
POSTGRES_CLIENT_IMAGE=postgres:16-alpine
```

Set the CORS origin to the dashboard's exact origin. The planned dashboard origin is `https://warehouse.miftahulhabib.my.id`. Change it if the dashboard uses another host. Use the PostgreSQL TLS mode required by the shared server. Set `INVENTORY_API_IMAGE` to the versioned Docker Hub image that you deploy. `POSTGRES_CLIENT_IMAGE` must use the same PostgreSQL major version as the shared server. Keep `.env` out of the repository and image, and restrict it on the VPS:

```sh
chmod 600 .env
```

Copy `deploy/docker-compose.prod.yml` from the monorepo to the VPS deployment directory. Then, from that directory, validate the Compose configuration and start the API:

```sh
docker compose -f docker-compose.prod.yml config
docker compose -f docker-compose.prod.yml up -d api
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs migrate api
```

Compose runs the migrations and waits for them to finish successfully before starting the API. The API is reachable only from containers on the shared network, using the `inventory-api` network alias on port 8080. It has a Compose healthcheck for `GET /health`.

Seed the initial administrator once. Enter the password at the prompt so it is not saved in `.env` or shell history:

```sh
read -r -s -p "Initial admin password: " SEED_ADMIN_PASSWORD
printf '\n'
export SEED_ADMIN_PASSWORD
docker compose --profile bootstrap -f docker-compose.prod.yml run --rm -e SEED_ADMIN_PASSWORD seed-admin
unset SEED_ADMIN_PASSWORD
```

Add a site block to the existing Caddyfile:

```caddyfile
warehouse-api.miftahulhabib.my.id {
    reverse_proxy inventory-api:8080
}
```

Ensure Caddy joins `shared-net` and reload it. Verify the Cloudflare DNS record for `warehouse-api.miftahulhabib.my.id` is proxied and points to the VPS IPv4 address. Add an `AAAA` record only if the VPS has a working public IPv6 address. Caddy obtains and renews the HTTPS certificate; verify the route with `curl -fsS https://warehouse-api.miftahulhabib.my.id/health` and test login before sending frontend traffic.

### Backups and restore checks

`../../deploy/backup-inventory.sh` runs `pg_dump` from a temporary PostgreSQL client container on the shared network. It writes custom-format dumps with mode `0600` and does not delete older backups. Set a retention policy for the VPS disk separately.

Install a daily root cron entry, adjusting the deployment and backup paths:

```cron
0 2 * * * INVENTORY_ENV_FILE=/opt/inventory-api/.env BACKUP_DIR=/var/backups/inventory /bin/sh /opt/inventory-api/deploy/backup-inventory.sh >> /var/log/inventory-backup.log 2>&1
```

After a backup completes, test that it can be restored into a separate temporary PostgreSQL container with no network access:

```sh
sudo INVENTORY_ENV_FILE=/opt/inventory-api/.env /bin/sh /opt/inventory-api/deploy/restore-test-inventory.sh /var/backups/inventory/<backup-file>.dump
```

The restore check removes only its own temporary container and verifies that the users, products, and stock movement tables were restored.
