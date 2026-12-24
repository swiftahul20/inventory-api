-- name: ListSuppliers :many
SELECT id, name, contact_name, email, phone, created_at, updated_at
FROM suppliers
ORDER BY name, id;

-- name: GetSupplier :one
SELECT id, name, contact_name, email, phone, created_at, updated_at
FROM suppliers
WHERE id = sqlc.arg(id);

-- name: CreateSupplier :one
INSERT INTO suppliers (name, contact_name, email, phone)
VALUES (sqlc.arg(name), sqlc.arg(contact_name), sqlc.arg(email), sqlc.arg(phone))
RETURNING id, name, contact_name, email, phone, created_at, updated_at;

-- name: UpdateSupplier :one
UPDATE suppliers
SET name = sqlc.arg(name),
    contact_name = sqlc.arg(contact_name),
    email = sqlc.arg(email),
    phone = sqlc.arg(phone),
    updated_at = NOW()
WHERE id = sqlc.arg(id)
RETURNING id, name, contact_name, email, phone, created_at, updated_at;

-- name: DeleteSupplier :execrows
DELETE FROM suppliers
WHERE id = sqlc.arg(id);
