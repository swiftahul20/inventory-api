# Inventory dashboard

This repository contains the React dashboard and Go API in one monorepo.

## Project layout

```text
apps/
  api/       Go API, database migrations, and API documentation
  web/       React and Vite dashboard
packages/
  shared/    TypeScript types shared by web packages
  ui/        React UI components
deploy/      Production Compose file and database backup scripts
```

The frontend keeps its current authentication, user, role, and menu features. The Go API does not provide all of those endpoints yet. Backend support and frontend API integration remain separate work.

## Install and run the project

Install the Bun workspace dependencies from the repository root:

```sh
bun install
```

Create `apps/api/.env` from `apps/api/.env.example` and set its local database URL. Create `apps/web/.env.local` from `apps/web/.env.example` and set the API URLs for your machine. Start Docker Desktop, then run:

```sh
bun run dev
```

The command starts the local PostgreSQL container and then starts the Go API and Vite app. Turbo runs both app processes. The Go API reads `apps/api/.env`.

On a new database, apply the migrations before you use API routes. See the local database setup in [apps/api/README.md](apps/api/README.md).

Press `Ctrl+C` to stop the API and Vite processes. PostgreSQL stays running in Docker. Stop it when needed:

```sh
docker compose --project-name inventory-api -f apps/api/docker-compose.yml stop postgres
```

Build and check the workspaces:

```sh
bun run build
bun run lint
bun run typecheck
```

The frontend signs in through the Go API at `/api/v1/auth` and keeps its JWT in the current tab's session storage. `apps/web/.env.local` sets the local Go API URL and the existing internal service URL. The production build reads `apps/web/.env.production`; set `VITE_INTERNAL_API_URL` if production has a separate service for `/internal`. Change the public API URLs to match the deployment. These `VITE_` values are included in frontend requests and are not secrets. The Go API does not provide the users, roles, or sidebar-menu endpoints yet.

## Test the API

From the repository root, run the API or its tests:

```sh
bun run api:dev
bun run api:test
```

The API README has its configuration and database setup details: [apps/api/README.md](apps/api/README.md).

## Deploy

Build and publish the API image, then deploy it to the VPS by following [the VPS deployment guide](apps/api/docs/vps-deployment.md). The production Compose file and backup scripts are in `deploy/`.
