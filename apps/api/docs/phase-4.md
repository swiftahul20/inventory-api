# Phase 4 verification

Implemented product schema, constraints, partial SKU uniqueness, soft deletion, keyset pagination, allowlisted sort fields, filters, trigram search, optional totals, and an adjustable `pgx.CopyFrom` seeder.

The database contains 1,000,000 active seeded products. Product create and update requests reject unknown fields, including `stock_quantity`; new products begin with zero stock. Category and supplier foreign keys prevent deleting referenced records.

Verified with:

- `go test ./...` and `go vet ./...`
- Live product CRUD, including case-insensitive active SKU uniqueness and SKU reuse after soft deletion
- Live keyset pagination by SKU and price
- Live validation, search filters, and foreign-key conflict checks
- `EXPLAIN (ANALYZE, BUFFERS)` for list, search, and category/supplier low-stock filters
- 200-request warm-cache p95 benchmarks in [benchmarks.md](./benchmarks.md)

The measured selective search met the 100 ms warm-cache p95 target. A common phrase shared by the synthetic names took 149 ms in a PostgreSQL query plan, so the benchmark report records the limitation instead of claiming a universal latency bound.
