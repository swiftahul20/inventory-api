-- +goose Up
CREATE INDEX products_search_trgm_active_idx
    ON products USING GIN (lower(name || ' ' || sku) gin_trgm_ops)
    WHERE deleted_at IS NULL;

-- +goose Down
DROP INDEX products_search_trgm_active_idx;
