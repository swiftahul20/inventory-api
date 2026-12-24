#!/bin/sh
set -eu

if [ "$#" -ne 1 ] || [ ! -r "$1" ] || [ ! -s "$1" ]; then
    printf 'Usage: %s <non-empty custom-format backup>\n' "$0" >&2
    exit 2
fi

if [ -n "${INVENTORY_ENV_FILE:-}" ]; then
    if [ ! -r "$INVENTORY_ENV_FILE" ]; then
        printf 'Cannot read environment file: %s\n' "$INVENTORY_ENV_FILE" >&2
        exit 1
    fi
    set -a
    . "$INVENTORY_ENV_FILE"
    set +a
fi

postgres_client_image=${POSTGRES_CLIENT_IMAGE:-postgres:16-alpine}
container_name="inventory-restore-test-$(date -u +%Y%m%dT%H%M%SZ)-$$"
created=0

cleanup() {
    if [ "$created" -eq 1 ]; then
        docker rm -f "$container_name" >/dev/null 2>&1 || true
    fi
}
trap cleanup EXIT

docker run --rm --detach \
    --name "$container_name" \
    --network none \
    --env POSTGRES_PASSWORD=restore-test \
    --env POSTGRES_DB=restore_test \
    "$postgres_client_image" >/dev/null
created=1

attempt=0
until docker exec "$container_name" pg_isready -h 127.0.0.1 -U postgres -d restore_test >/dev/null 2>&1; do
    attempt=$((attempt + 1))
    if [ "$attempt" -ge 60 ]; then
        printf 'Temporary PostgreSQL did not become ready.\n' >&2
        exit 1
    fi
    sleep 1
done

docker exec -i "$container_name" pg_restore --username=postgres --exit-on-error --no-owner --no-acl --dbname=restore_test < "$1"

table_count=$(docker exec "$container_name" psql -U postgres -d restore_test -Atc "SELECT count(*) FROM pg_tables WHERE schemaname = 'public' AND tablename IN ('users', 'products', 'stock_movements');")
if [ "$table_count" -ne 3 ]; then
    printf 'Restore check found %s of 3 required tables.\n' "$table_count" >&2
    exit 1
fi

printf 'Restore check passed: users, products, and stock_movements are present.\n'
