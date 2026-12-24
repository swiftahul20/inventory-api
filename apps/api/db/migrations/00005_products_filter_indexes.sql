-- +goose Up
CREATE INDEX products_category_supplier_active_idx
    ON products (category_id, supplier_id, created_at DESC, id DESC)
    WHERE deleted_at IS NULL;

CREATE INDEX products_category_supplier_low_stock_active_idx
    ON products (category_id, supplier_id, created_at DESC, id DESC)
    WHERE deleted_at IS NULL AND stock_quantity <= min_stock;

-- +goose Down
DROP INDEX products_category_supplier_low_stock_active_idx;
DROP INDEX products_category_supplier_active_idx;
