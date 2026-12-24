.PHONY: run migrate-up migrate-down sqlc test seed-admin seed-products reconcile-stock

run:
	go run ./cmd/api

migrate-up:
	go run github.com/pressly/goose/v3/cmd/goose@latest -dir db/migrations postgres "$(DATABASE_URL)" up

migrate-down:
	go run github.com/pressly/goose/v3/cmd/goose@latest -dir db/migrations postgres "$(DATABASE_URL)" down

sqlc:
	sqlc generate

test:
	go test ./...

seed-admin:
	go run ./cmd/seed-admin

seed-products:
	go run ./cmd/seed-products

reconcile-stock:
	go run ./cmd/reconcile-stock
