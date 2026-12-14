# Phase 3 verification

Implemented category and supplier CRUD with SQL migrations and sqlc queries. The repository translates missing rows, unique-name conflicts, and foreign-key conflicts into service errors. Foreign-key delete conflicts take effect when products reference these records.

Admins can write both resources. Any authenticated user can read them. Handlers validate input and return the shared JSON envelopes.

Verified with `go test ./...` and live requests for create, list, get, update, and delete. Live checks also confirmed that unauthenticated reads return `401`, duplicate names return `409`, and invalid supplier email returns `400`.

The API request and response examples are in [api-documentation.md](./api-documentation.md).
