-- name: GetDashboardSummary :one
SELECT COUNT(*)::bigint AS total_products,
       COALESCE(SUM(stock_quantity), 0)::bigint AS total_stock_units,
       COUNT(*) FILTER (WHERE stock_quantity <= min_stock)::bigint AS low_stock_count,
       COALESCE(SUM(price * stock_quantity), 0)::text AS total_inventory_value
FROM products
WHERE deleted_at IS NULL;

-- name: ListDashboardRecentMovements :many
SELECT sm.id, sm.product_id, p.sku AS product_sku, p.name AS product_name,
       sm.movement_type, sm.quantity, sm.reason, sm.created_at
FROM stock_movements AS sm
JOIN products AS p ON p.id = sm.product_id
WHERE sm.created_by IS NOT NULL
ORDER BY sm.created_at DESC, sm.id DESC
LIMIT sqlc.arg(page_size);

-- name: ListDashboardMovementCountsByDay :many
WITH bounds AS (
    SELECT timezone('UTC', statement_timestamp())::date - (sqlc.arg(days)::int - 1) AS first_day,
           timezone('UTC', statement_timestamp())::date AS last_day
),
calendar AS (
    SELECT generate_series(first_day, last_day, INTERVAL '1 day')::date AS movement_date
    FROM bounds
)
SELECT calendar.movement_date,
       COUNT(sm.id)::bigint AS movement_count
FROM calendar
LEFT JOIN stock_movements AS sm
    ON sm.created_at >= (calendar.movement_date::timestamp AT TIME ZONE 'UTC')
   AND sm.created_at < ((calendar.movement_date + 1)::timestamp AT TIME ZONE 'UTC')
   AND sm.created_by IS NOT NULL
GROUP BY calendar.movement_date
ORDER BY calendar.movement_date;

-- name: ListDashboardLowStockProducts :many
SELECT id, sku, name, stock_quantity, min_stock
FROM products
WHERE deleted_at IS NULL
  AND stock_quantity <= min_stock
ORDER BY stock_quantity ASC, id ASC
LIMIT sqlc.arg(page_size);
