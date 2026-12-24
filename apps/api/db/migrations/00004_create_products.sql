-- +goose Up
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE products (
    id BIGSERIAL PRIMARY KEY,
    sku TEXT NOT NULL,
    name TEXT NOT NULL,
    category_id BIGINT REFERENCES categories(id) ON DELETE RESTRICT,
    supplier_id BIGINT REFERENCES suppliers(id) ON DELETE RESTRICT,
    price NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
    stock_quantity BIGINT NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
    min_stock BIGINT NOT NULL DEFAULT 0 CHECK (min_stock >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX products_sku_active_unique_idx
    ON products (lower(sku))
    WHERE deleted_at IS NULL;

CREATE INDEX products_category_active_idx
    ON products (category_id)
    WHERE deleted_at IS NULL;

CREATE INDEX products_supplier_active_idx
    ON products (supplier_id)
    WHERE deleted_at IS NULL;

CREATE INDEX products_name_active_idx
    ON products (lower(name), id)
    WHERE deleted_at IS NULL;

CREATE INDEX products_sku_active_idx
    ON products (lower(sku), id)
    WHERE deleted_at IS NULL;

CREATE INDEX products_price_active_idx
    ON products (price, id)
    WHERE deleted_at IS NULL;

CREATE INDEX products_created_active_idx
    ON products (created_at DESC, id DESC)
    WHERE deleted_at IS NULL;

CREATE INDEX products_low_stock_active_idx
    ON products (stock_quantity, id)
    WHERE deleted_at IS NULL AND stock_quantity <= min_stock;

CREATE INDEX products_name_trgm_active_idx
    ON products USING GIN (name gin_trgm_ops)
    WHERE deleted_at IS NULL;

CREATE INDEX products_sku_trgm_active_idx
    ON products USING GIN (sku gin_trgm_ops)
    WHERE deleted_at IS NULL;

-- +goose Down
DROP TABLE products;
