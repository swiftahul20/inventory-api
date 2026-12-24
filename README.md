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

## Install and run the dashboard

Install the Bun workspace dependencies from the repository root:

```sh
bun install
```

Start the Vite app:

```sh
bun run dev --filter=web
```

Build and check the frontend workspace:

```sh
bun run build
bun run lint
bun run typecheck
```

The current Vite development proxy targets `localhost:3010` for `/api/auth` and `/internal`. Keep that service running when you need those frontend features.

## Run and test the API

Set the API environment in `apps/api/.env` and start the required local PostgreSQL service from `apps/api`:

```sh
cd apps/api
docker compose up -d postgres
```

From the repository root, run the API or its tests:

```sh
bun run api:dev
bun run api:test
```

The API README has its configuration and database setup details: [apps/api/README.md](apps/api/README.md).

## Deploy

Build and publish the API image, then deploy it to the VPS by following [the VPS deployment guide](apps/api/docs/vps-deployment.md). The production Compose file and backup scripts are in `deploy/`.
