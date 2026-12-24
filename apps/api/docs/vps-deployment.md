# Deploy the inventory API to the VPS

Use this guide to build, publish, and deploy the inventory API.

The guide uses ASD-STE100-style wording. It is not a certified STE document.

This guide uses these values:

- Docker Hub image: `swiftah20/inventory-api`
- VPS directory: `/root/inventory-api`
- PostgreSQL container: `shared-postgres`
- Docker network: `shared-net`
- Database: `inventory`
- Database role: `inventory_app`
- API host: `warehouse-api.miftahulhabib.my.id`
- Planned dashboard host: `warehouse.miftahulhabib.my.id`

Replace a placeholder before you run a command. Do not paste passwords, tokens, or the VPS `.env` into chat.

The production Compose file uses the service name `api`. It gives that service the network alias `inventory-api`. Use `api` in Compose commands. Use `inventory-api` as the Caddy upstream.

## Prepare PostgreSQL once

Skip this section if the `inventory` database and `inventory_app` role already exist.

On the VPS, connect to the shared PostgreSQL container:

```sh
docker exec -it shared-postgres psql -U admin -d postgres
```

Run these commands at the `psql` prompt:

```sql
CREATE ROLE inventory_app LOGIN;
\password inventory_app
CREATE DATABASE inventory OWNER inventory_app;
\connect inventory
GRANT CONNECT ON DATABASE inventory TO inventory_app;
GRANT USAGE, CREATE ON SCHEMA public TO inventory_app;
\q
```

`psql` asks for the role password. Keep the password private. URL-encode special characters when you add it to `DATABASE_URL`.

## Prepare the VPS directory

On the VPS, create the deployment directory:

```sh
mkdir -p /root/inventory-api/deploy
```

Open PowerShell on your computer. Change to the `inventory-dashboard` monorepo directory. Copy the production Compose file and backup scripts:

```powershell
scp .\deploy\docker-compose.prod.yml root@YOUR_VPS:/root/inventory-api/
scp .\deploy\backup-inventory.sh root@YOUR_VPS:/root/inventory-api/deploy/
scp .\deploy\restore-test-inventory.sh root@YOUR_VPS:/root/inventory-api/deploy/
```

Replace `root@YOUR_VPS` with the SSH host that you use for the VPS.

Do not copy your local `.env` to the VPS. Create a separate production file:

```sh
nano /root/inventory-api/.env
```

Add these settings. Replace every placeholder:

```dotenv
APP_ENV=production
HTTP_PORT=8080
DATABASE_URL=postgres://inventory_app:<URL_ENCODED_PASSWORD>@shared-postgres:5432/inventory?sslmode=disable
JWT_SECRET=<PRIVATE_RANDOM_SECRET>
JWT_EXPIRATION=15m
CORS_ALLOWED_ORIGIN=https://warehouse.miftahulhabib.my.id
SHARED_DOCKER_NETWORK=shared-net
INVENTORY_API_IMAGE=swiftah20/inventory-api:<VERSION>
POSTGRES_CLIENT_IMAGE=postgres:16-alpine
SEED_ADMIN_NAME=Inventory Admin
SEED_ADMIN_EMAIL=<ADMIN_EMAIL>
```

Use the exact dashboard origin for `CORS_ALLOWED_ORIGIN`. Change the example if the dashboard uses another host.

Use `shared-postgres` as the database host. Do not use `localhost`. The API runs in a separate container.

Generate a private JWT secret on the VPS:

```sh
openssl rand -hex 32
```

Copy the result into `JWT_SECRET`. Do not store the result in this guide.

Do not add `SEED_ADMIN_PASSWORD` to `.env`. The seed step prompts for that password.

Restrict access to the production `.env`:

```sh
chmod 600 /root/inventory-api/.env
```

## Add the API DNS record

In the Cloudflare zone `miftahulhabib.my.id`, add this record:

| Field | Value |
|---|---|
| Type | `A` |
| Name | `warehouse-api` |
| Content | VPS public IPv4 address |
| Proxy status | Proxied |

Add an `AAAA` record only if the VPS has a working public IPv6 address.

Check public DNS from the VPS:

```sh
dig @1.1.1.1 +short A warehouse-api.miftahulhabib.my.id
```

Cloudflare proxy records return Cloudflare IP addresses. This is expected.

## Configure and reload Caddy

Keep the existing sites in `/root/caddy/Caddyfile`. Add this site block:

```caddyfile
warehouse-api.miftahulhabib.my.id {
    reverse_proxy inventory-api:8080
}
```

Caddy and the API must both use `shared-net`. The Compose file adds the `inventory-api` alias to the API container.

Validate the Caddyfile:

```sh
docker exec caddy caddy validate --config /etc/caddyfile --adapter caddyfile
```

Reload Caddy:

```sh
docker exec caddy caddy reload --config /etc/caddyfile --adapter caddyfile
```

## Build and publish a release

Run these commands in PowerShell from the `inventory-dashboard` monorepo directory.

Run the tests:

```powershell
go -C apps/api test ./...
```

Sign in to Docker Hub:

```powershell
docker login
```

Choose a new version tag for each release. Do not reuse a version tag. The example below uses `v1.2.3`; replace it with your release tag.

```powershell
$tag = "v1.2.3"
docker buildx inspect --bootstrap
docker buildx build --file apps/api/Dockerfile --platform linux/amd64,linux/arm64 --push --tag "swiftah20/inventory-api:$tag" --tag "swiftah20/inventory-api:latest" apps/api
```

This command publishes one version tag and updates `latest`. Keep the version tag in production. It lets you identify and restore a release.

Check the published image:

```powershell
docker buildx imagetools inspect "swiftah20/inventory-api:$tag"
```

The image supports `linux/amd64` and `linux/arm64`.

## Pull and start the release

On the VPS, edit the production `.env`:

```sh
nano /root/inventory-api/.env
```

Set `INVENTORY_API_IMAGE` to the version tag that you just published. For example:

```dotenv
INVENTORY_API_IMAGE=swiftah20/inventory-api:v1.2.3
```

Do not use `latest` for the production value. Keep the previous version tag so you can select it if you need to roll back.

Validate the Compose file:

```sh
cd /root/inventory-api
docker compose --env-file .env -f docker-compose.prod.yml config -q
```

Pull the image:

```sh
docker compose --env-file .env -f docker-compose.prod.yml pull
```

The Docker Hub image is public. The VPS does not need `docker login`.

Back up the database before a release that changes database migrations. Then start the API:

```sh
docker compose --env-file .env -f docker-compose.prod.yml up -d api
```

Compose runs the `migrate` job before it starts `api`. The migration container exits when it finishes. This is expected.

Check the service and migration logs:

```sh
docker compose --env-file .env -f docker-compose.prod.yml ps
docker compose --env-file .env -f docker-compose.prod.yml logs --tail=80 migrate api
```

The `api` service must show `Up (healthy)`.

## Create the first admin

Run this step once after the database migrations succeed. Use an admin password with at least 8 characters. Do not use the placeholder in `.env.example`.

Run this command from `/root/inventory-api`:

```sh
(
  read -r -s -p "Initial admin password: " SEED_ADMIN_PASSWORD
  printf '\n'
  export SEED_ADMIN_PASSWORD
  docker compose --env-file .env --profile bootstrap -f docker-compose.prod.yml run --rm -e SEED_ADMIN_PASSWORD seed-admin
)
```

The command does not echo the password. Compose reads `SEED_ADMIN_EMAIL` from the production `.env`.

To reset the password, run the seed command again with the same `SEED_ADMIN_EMAIL` and a new password. The seed command updates the user with that email.

## Check the API and login

Check the public health endpoint:

```sh
curl -i https://warehouse-api.miftahulhabib.my.id/health
```

The endpoint should return `200 OK`.

Use Postman or another API client to test login:

- Method: `POST`
- URL: `https://warehouse-api.miftahulhabib.my.id/api/v1/auth/login`
- Header: `Content-Type: application/json`
- Body type: raw JSON

Use this body. Replace both values:

```json
{
  "email": "<ADMIN_EMAIL>",
  "password": "<ADMIN_PASSWORD>"
}
```

A successful login returns `200 OK` and an access token. Keep the token private.

To check the token, send a `GET` request to:

```text
https://warehouse-api.miftahulhabib.my.id/api/v1/auth/me
```

Set the Authorization type to Bearer Token. Paste the access token into the client. The endpoint should return `200 OK`.

## Back up and test a restore

Run a backup on the VPS:

```sh
INVENTORY_ENV_FILE=/root/inventory-api/.env BACKUP_DIR=/var/backups/inventory /bin/sh /root/inventory-api/deploy/backup-inventory.sh
```

The script writes a custom-format dump to `/var/backups/inventory`. It sets the directory and file permissions. Check that the dump exists:

```sh
ls -lh /var/backups/inventory
```

Test a restore with the newest dump. Replace `<BACKUP_FILE>` with its file name:

```sh
INVENTORY_ENV_FILE=/root/inventory-api/.env /bin/sh /root/inventory-api/deploy/restore-test-inventory.sh /var/backups/inventory/<BACKUP_FILE>
```

The script restores the dump into a temporary PostgreSQL container with no network. It removes only that temporary container after the test.

The backup script does not remove old dumps. Set a retention policy and check the available disk space.

Add a daily backup to the root crontab:

```sh
crontab -e
```

Add this line:

```cron
0 2 * * * INVENTORY_ENV_FILE=/root/inventory-api/.env BACKUP_DIR=/var/backups/inventory /bin/sh /root/inventory-api/deploy/backup-inventory.sh >> /var/log/inventory-backup.log 2>&1
```

These backups stay on the VPS. Copy them to another system to protect them from VPS disk loss.

## Roll back to an earlier image

Set `INVENTORY_API_IMAGE` in `/root/inventory-api/.env` to the previous version tag. Then run:

```sh
cd /root/inventory-api
docker compose --env-file .env -f docker-compose.prod.yml pull
docker compose --env-file .env -f docker-compose.prod.yml up -d api
```

An image rollback does not roll back database migrations. Check migration compatibility before you deploy. Restore a database backup only when the release requires it.

## Fix common errors

| Error | Action |
|---|---|
| `service api refers to undefined network shared` | Put the top-level `networks:` section at the same indentation as `services:`. Connect `api`, `migrate`, and `seed-admin` to `shared`. |
| `lookup shared-postgres: no such host` | Check that `SHARED_DOCKER_NETWORK=shared-net`. Check that the API joins `shared-net`. |
| API container restarts | Read `docker compose ... logs --tail=80 api`. Check the database host and credentials. |
| `VALIDATION_ERROR` for `password` | Send a non-empty password with at least 8 characters. Use raw JSON in the API client. |
| `curl` cannot resolve the host | Check the `warehouse-api` record in the `miftahulhabib.my.id` Cloudflare zone. Wait for DNS updates. |
| `dig @1.1.1.1` resolves the host but `curl` does not | Test with `curl --resolve 'warehouse-api.miftahulhabib.my.id:443:<CLOUDFLARE_IP>' https://warehouse-api.miftahulhabib.my.id/health`. Replace `<CLOUDFLARE_IP>` with an address from `dig`. |
