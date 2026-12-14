.PHONY: run migrate-up migrate-down sqlc test

run:
	go run ./cmd/api

migrate-up:
	go run github.com/pressly/goose/v3/cmd/goose@latest -dir db/migrations postgres "$(DATABASE_URL)" up

migrate-down:
	go run github.com/pressly/goose/v3/cmd/goose@latest -dir db/migrations postgres "$(DATABASE_URL)" down

sqlc:
	go run github.com/sqlc-dev/sqlc/cmd/sqlc@latest generate

test:
	go test ./...
