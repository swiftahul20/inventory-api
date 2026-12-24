-- +goose Up
CREATE INDEX stock_movements_dashboard_activity_idx
    ON stock_movements (created_at DESC, id DESC)
    WHERE created_by IS NOT NULL;

-- +goose Down
DROP INDEX stock_movements_dashboard_activity_idx;
