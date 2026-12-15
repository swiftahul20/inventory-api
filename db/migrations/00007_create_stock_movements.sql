-- +goose Up
CREATE TABLE stock_movements (
    id BIGSERIAL PRIMARY KEY,
    product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    movement_type TEXT NOT NULL CHECK (movement_type IN ('in', 'out', 'adjustment')),
    quantity BIGINT NOT NULL CHECK (quantity <> 0),
    reason TEXT NOT NULL,
    created_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (
        (movement_type = 'in' AND quantity > 0) OR
        (movement_type = 'out' AND quantity < 0) OR
        movement_type = 'adjustment'
    )
);

INSERT INTO stock_movements (product_id, movement_type, quantity, reason)
SELECT id, 'adjustment', stock_quantity, 'Opening balance recorded when the movement ledger was introduced'
FROM products
WHERE stock_quantity > 0;

CREATE INDEX stock_movements_product_created_idx
    ON stock_movements (product_id, created_at DESC, id DESC);

CREATE INDEX stock_movements_created_idx
    ON stock_movements (created_at DESC, id DESC);

-- +goose Down
DROP TABLE stock_movements;
