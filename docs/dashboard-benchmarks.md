# Dashboard summary benchmark

## Dataset and method

- Database: PostgreSQL 16 in Docker Compose
- Dataset: 1,000,000 active products and approximately 1,000,000 opening-balance movements
- Query plans: `EXPLAIN (ANALYZE, BUFFERS)`
- API measurements: authenticated in-process requests to `GET /api/v1/dashboard/summary`, using the local PostgreSQL database
- Measurements are local and do not predict production latency.

## Findings

The first query plan for the daily chart joined the calendar to the movements once per day. PostgreSQL read close to one million index entries for each chart date. The seven-day plan took 2.66 seconds; the 30-day plan took 1.45 seconds. Both exceeded a reasonable interactive dashboard response time.

Opening-balance movements use `created_by IS NULL` and are excluded from recent activity and chart counts. Migration `00008_add_dashboard_activity_index.sql` adds the partial index `stock_movements_dashboard_activity_idx` for user-created movement activity. The chart query remains sargable on `created_at`; it returns one daily aggregate per UTC date, including zero-count dates.

After applying the migration, the summary endpoint on this seed database returned in 1.45 seconds for the seven-day range and 1.10 seconds for the 30-day range. A repeated seven-day request served from the 15-second in-process cache in under one millisecond. The summary aggregate scans the million active products to provide exact totals, so the first uncached response is still dominated by that aggregate rather than the recent-activity and low-stock queries.

The recent-movements query returned its first 10 rows in 0.24 ms using the movement ordering index. The top-10 low-stock query returned in 0.11 ms using `products_low_stock_active_idx`. Cached results have a 15-second TTL and are kept separately for the 7-day and 30-day chart ranges.

The seeded database had no user-created movements when the dashboard was benchmarked, because its movement rows are opening balances. The endpoint integration test confirms the result shape and cache behavior against the database, and the query plans confirm that the partial activity index serves chart windows when user movements are present. The measured summary times are therefore a baseline for this local dataset, not a representative live-activity workload.

## Reproducing

Start PostgreSQL, apply migrations, and run the authenticated endpoint integration test:

```powershell
docker compose up -d postgres
go run github.com/pressly/goose/v3/cmd/goose@latest -dir db/migrations postgres "postgres://inventory:inventory@localhost:5432/inventory?sslmode=disable" up
$env:INVENTORY_TEST_DATABASE_URL = "postgres://inventory:inventory@localhost:5432/inventory?sslmode=disable"
go test ./cmd/api -run '^TestDashboardSummaryEndpoint$' -count=1 -v
```

Use the SQL in `db/queries/dashboard.sql` with `EXPLAIN (ANALYZE, BUFFERS)` to inspect plans after data or index changes. Run `ANALYZE products; ANALYZE stock_movements;` first if planner statistics are stale.
