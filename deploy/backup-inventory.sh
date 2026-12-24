#!/bin/sh
set -eu

if [ -n "${INVENTORY_ENV_FILE:-}" ]; then
    if [ ! -r "$INVENTORY_ENV_FILE" ]; then
        printf 'Cannot read environment file: %s\n' "$INVENTORY_ENV_FILE" >&2
        exit 1
    fi
    set -a
    . "$INVENTORY_ENV_FILE"
    set +a
fi

: "${DATABASE_URL:?DATABASE_URL must be set}"
: "${SHARED_DOCKER_NETWORK:?SHARED_DOCKER_NETWORK must be set}"

postgres_client_image=${POSTGRES_CLIENT_IMAGE:-postgres:16-alpine}
backup_dir=${BACKUP_DIR:-/var/backups/inventory}
timestamp=$(date -u +%Y%m%dT%H%M%SZ)-$$
backup_file="$backup_dir/inventory-$timestamp.dump"
temporary_file="$backup_file.tmp"

mkdir -p "$backup_dir"
chmod 700 "$backup_dir"
trap 'rm -f "$temporary_file"' EXIT

docker run --rm --network "$SHARED_DOCKER_NETWORK" --env DATABASE_URL "$postgres_client_image" sh -ec 'exec pg_dump --format=custom --no-owner --no-acl "$DATABASE_URL"' > "$temporary_file"

if [ ! -s "$temporary_file" ]; then
    printf 'PostgreSQL produced an empty backup.\n' >&2
    exit 1
fi

chmod 600 "$temporary_file"
mv "$temporary_file" "$backup_file"
printf 'Created backup: %s\n' "$backup_file"
