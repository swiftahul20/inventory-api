-- name: GetUserByEmail :one
SELECT id, name, email, password_hash, role, created_at
FROM users
WHERE lower(email) = lower(sqlc.arg(email))
LIMIT 1;

-- name: GetUserByID :one
SELECT id, name, email, password_hash, role, created_at
FROM users
WHERE id = sqlc.arg(id);

-- name: CreateUser :one
INSERT INTO users (name, email, password_hash, role)
VALUES (sqlc.arg(name), sqlc.arg(email), sqlc.arg(password_hash), sqlc.arg(role))
ON CONFLICT (email) DO UPDATE
SET name = EXCLUDED.name,
    password_hash = EXCLUDED.password_hash,
    role = EXCLUDED.role
RETURNING id, name, email, password_hash, role, created_at;
