-- name: GetProduct :one
SELECT id, sku, name, category_id, supplier_id, price::text AS price,
       stock_quantity, min_stock, created_at, updated_at, deleted_at
FROM products
WHERE id = sqlc.arg(id) AND deleted_at IS NULL;

-- name: CreateProduct :one
INSERT INTO products (sku, name, category_id, supplier_id, price, min_stock)
VALUES (sqlc.arg(sku), sqlc.arg(name), sqlc.narg(category_id), sqlc.narg(supplier_id),
        sqlc.arg(price)::numeric, sqlc.arg(min_stock))
RETURNING id, sku, name, category_id, supplier_id, price::text AS price,
          stock_quantity, min_stock, created_at, updated_at, deleted_at;

-- name: UpdateProduct :one
UPDATE products
SET sku = sqlc.arg(sku),
    name = sqlc.arg(name),
    category_id = sqlc.narg(category_id),
    supplier_id = sqlc.narg(supplier_id),
    price = sqlc.arg(price)::numeric,
    min_stock = sqlc.arg(min_stock),
    updated_at = NOW()
WHERE id = sqlc.arg(id) AND deleted_at IS NULL
RETURNING id, sku, name, category_id, supplier_id, price::text AS price,
          stock_quantity, min_stock, created_at, updated_at, deleted_at;

-- name: SoftDeleteProduct :execrows
UPDATE products
SET deleted_at = NOW(), updated_at = NOW()
WHERE id = sqlc.arg(id) AND deleted_at IS NULL;

-- name: ListProducts :many
SELECT id, sku, name, category_id, supplier_id, price::text AS price,
       stock_quantity, min_stock, created_at, updated_at, deleted_at
FROM products
WHERE deleted_at IS NULL
ORDER BY created_at DESC, id DESC
LIMIT sqlc.arg(page_size);
