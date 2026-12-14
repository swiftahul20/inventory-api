-- name: ListCategories :many
SELECT id, name, description, created_at, updated_at
FROM categories
ORDER BY name, id;

-- name: GetCategory :one
SELECT id, name, description, created_at, updated_at
FROM categories
WHERE id = sqlc.arg(id);

-- name: CreateCategory :one
INSERT INTO categories (name, description)
VALUES (sqlc.arg(name), sqlc.arg(description))
RETURNING id, name, description, created_at, updated_at;

-- name: UpdateCategory :one
UPDATE categories
SET name = sqlc.arg(name),
    description = sqlc.arg(description),
    updated_at = NOW()
WHERE id = sqlc.arg(id)
RETURNING id, name, description, created_at, updated_at;

-- name: DeleteCategory :execrows
DELETE FROM categories
WHERE id = sqlc.arg(id);
