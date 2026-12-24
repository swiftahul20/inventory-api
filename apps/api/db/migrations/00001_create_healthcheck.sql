-- +goose Up
CREATE TABLE IF NOT EXISTS healthcheck (
    id BIGSERIAL PRIMARY KEY,
    checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- +goose Down
DROP TABLE IF EXISTS healthcheck;
