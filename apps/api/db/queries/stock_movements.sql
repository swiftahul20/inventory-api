-- name: GetProductStockForUpdate :one
SELECT id, stock_quantity
FROM products
WHERE id = sqlc.arg(id) AND deleted_at IS NULL
FOR UPDATE;

-- name: ProductExists :one
SELECT EXISTS (
    SELECT 1
    FROM products
    WHERE id = sqlc.arg(id)
) AS exists;

-- name: InsertStockMovement :one
INSERT INTO stock_movements (product_id, movement_type, quantity, reason, created_by)
VALUES (sqlc.arg(product_id), sqlc.arg(movement_type), sqlc.arg(quantity), sqlc.arg(reason), sqlc.narg(created_by))
RETURNING id, product_id, movement_type, quantity, reason, created_by, created_at;

-- name: UpdateProductStock :execrows
UPDATE products
SET stock_quantity = sqlc.arg(stock_quantity),
    updated_at = NOW()
WHERE id = sqlc.arg(id) AND deleted_at IS NULL;

-- name: ReconcileStockMovements :many
SELECT p.id AS product_id,
       p.stock_quantity,
       COALESCE(SUM(sm.quantity), 0)::text AS movement_quantity
FROM products AS p
LEFT JOIN stock_movements AS sm ON sm.product_id = p.id
GROUP BY p.id, p.stock_quantity
HAVING p.stock_quantity::numeric <> COALESCE(SUM(sm.quantity), 0)
ORDER BY p.id;
