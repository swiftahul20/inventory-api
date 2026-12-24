package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"strconv"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"inventory-api/internal/config"
	"inventory-api/internal/dto"
	"inventory-api/internal/middleware"

	"github.com/jackc/pgx/v5/pgxpool"
)

func TestConcurrentOutflowRequestsKeepLedgerReconciled(t *testing.T) {
	databaseURL := os.Getenv("INVENTORY_TEST_DATABASE_URL")
	if databaseURL == "" {
		t.Skip("set INVENTORY_TEST_DATABASE_URL to run the PostgreSQL concurrency test")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 45*time.Second)
	defer cancel()
	poolConfig, err := pgxpool.ParseConfig(databaseURL)
	if err != nil {
		t.Fatalf("parse test database URL: %v", err)
	}
	poolConfig.MaxConns = 32
	pool, err := pgxpool.NewWithConfig(ctx, poolConfig)
	if err != nil {
		t.Fatalf("connect to test database: %v", err)
	}
	t.Cleanup(func() {
		pool.Close()
	})
	if err := pool.Ping(ctx); err != nil {
		t.Fatalf("ping test database: %v", err)
	}

	suffix := strconv.FormatInt(time.Now().UTC().UnixNano(), 10)
	var userID, productID int64
	if err := pool.QueryRow(ctx, `
		INSERT INTO users (name, email, password_hash, role)
		VALUES ('Movement concurrency test', $1, 'not-used-by-test', 'staff')
		RETURNING id`, "movement-test-"+suffix+"@example.invalid").Scan(&userID); err != nil {
		t.Fatalf("create test user: %v", err)
	}
	if err := pool.QueryRow(ctx, `
		INSERT INTO products (sku, name, price, stock_quantity, min_stock)
		VALUES ($1, 'Movement concurrency test product', 1.00, 10, 0)
		RETURNING id`, "MOVEMENT-TEST-"+suffix).Scan(&productID); err != nil {
		_, _ = pool.Exec(ctx, "DELETE FROM users WHERE id = $1", userID)
		t.Fatalf("create test product: %v", err)
	}
	t.Cleanup(func() {
		cleanupCtx, cleanupCancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cleanupCancel()
		if _, err := pool.Exec(cleanupCtx, "DELETE FROM stock_movements WHERE product_id = $1", productID); err != nil {
			t.Errorf("delete test movements: %v", err)
		}
		if _, err := pool.Exec(cleanupCtx, "DELETE FROM products WHERE id = $1", productID); err != nil {
			t.Errorf("delete test product: %v", err)
		}
		if _, err := pool.Exec(cleanupCtx, "DELETE FROM users WHERE id = $1", userID); err != nil {
			t.Errorf("delete test user: %v", err)
		}
	})
	if _, err := pool.Exec(ctx, `
		INSERT INTO stock_movements (product_id, movement_type, quantity, reason)
		VALUES ($1, 'adjustment', 10, 'Concurrency test opening stock')`, productID); err != nil {
		t.Fatalf("create opening movement: %v", err)
	}

	const jwtSecret = "phase-five-integration-test-secret"
	router := middleware.NewRouter("*", slog.New(slog.NewTextHandler(io.Discard, nil)))
	registerRoutes(router, pool, config.Config{JWTSecret: jwtSecret})
	token, err := middleware.GenerateToken(jwtSecret, time.Hour, middleware.AuthUser{
		ID: userID, Email: "movement-test-" + suffix + "@example.invalid", Role: "staff",
	})
	if err != nil {
		t.Fatalf("create test token: %v", err)
	}

	const attempts = 32
	var successes, insufficient atomic.Int64
	errorsFound := make(chan error, attempts)
	var workers sync.WaitGroup
	for range attempts {
		workers.Add(1)
		go func() {
			defer workers.Done()
			request := httptest.NewRequest(http.MethodPost,
				fmt.Sprintf("/api/v1/products/%d/movements", productID),
				bytes.NewBufferString(`{"type":"out","quantity":1,"reason":"Concurrent outflow test"}`))
			request.Header.Set("Authorization", "Bearer "+token)
			request.Header.Set("Content-Type", "application/json")
			response := httptest.NewRecorder()
			router.ServeHTTP(response, request)
			switch response.Code {
			case http.StatusCreated:
				var body struct {
					Data dto.StockMovement `json:"data"`
				}
				if err := json.Unmarshal(response.Body.Bytes(), &body); err != nil {
					errorsFound <- fmt.Errorf("decode successful movement response: %w", err)
				} else if body.Data.CreatedBy == nil || *body.Data.CreatedBy != userID {
					errorsFound <- fmt.Errorf("created_by = %v, want %d", body.Data.CreatedBy, userID)
				}
				successes.Add(1)
			case http.StatusConflict:
				var body struct {
					Error struct {
						Code string `json:"code"`
					} `json:"error"`
				}
				if err := json.Unmarshal(response.Body.Bytes(), &body); err != nil {
					errorsFound <- fmt.Errorf("decode conflict response: %w", err)
				} else if body.Error.Code != "INSUFFICIENT_STOCK" {
					errorsFound <- fmt.Errorf("conflict code = %q, want INSUFFICIENT_STOCK", body.Error.Code)
				}
				insufficient.Add(1)
			default:
				errorsFound <- fmt.Errorf("outflow status = %d, want 201 or 409: %s", response.Code, response.Body.String())
			}
		}()
	}
	workers.Wait()
	close(errorsFound)
	for err := range errorsFound {
		t.Error(err)
	}
	if got := successes.Load(); got != 10 {
		t.Errorf("successful outflows = %d, want 10", got)
	}
	if got := insufficient.Load(); got != attempts-10 {
		t.Errorf("rejected outflows = %d, want %d", got, attempts-10)
	}

	var stock, movementTotal int64
	if err := pool.QueryRow(ctx, `
		SELECT p.stock_quantity, COALESCE(SUM(sm.quantity), 0)::bigint
		FROM products AS p
		LEFT JOIN stock_movements AS sm ON sm.product_id = p.id
		WHERE p.id = $1
		GROUP BY p.id`, productID).Scan(&stock, &movementTotal); err != nil {
		t.Fatalf("read final stock and ledger sum: %v", err)
	}
	if stock < 0 {
		t.Errorf("stock quantity = %d, must not be negative", stock)
	}
	if stock != 0 || movementTotal != stock {
		t.Errorf("final stock = %d, movement sum = %d, want both zero", stock, movementTotal)
	}

	listRequest := func(path string) *httptest.ResponseRecorder {
		request := httptest.NewRequest(http.MethodGet, path, nil)
		request.Header.Set("Authorization", "Bearer "+token)
		response := httptest.NewRecorder()
		router.ServeHTTP(response, request)
		return response
	}
	firstPage := listRequest(fmt.Sprintf("/api/v1/products/%d/movements?type=out&limit=3", productID))
	if firstPage.Code != http.StatusOK {
		t.Fatalf("first movement page status = %d: %s", firstPage.Code, firstPage.Body.String())
	}
	var firstBody struct {
		Data []dto.StockMovement `json:"data"`
		Meta dto.ListMeta        `json:"meta"`
	}
	if err := json.Unmarshal(firstPage.Body.Bytes(), &firstBody); err != nil {
		t.Fatalf("decode first movement page: %v", err)
	}
	if len(firstBody.Data) != 3 || firstBody.Meta.NextCursor == nil {
		t.Fatalf("first page has %d movements and cursor %v, want 3 and a cursor", len(firstBody.Data), firstBody.Meta.NextCursor)
	}
	secondPage := listRequest(fmt.Sprintf("/api/v1/products/%d/movements?type=out&limit=3&cursor=%s",
		productID, url.QueryEscape(*firstBody.Meta.NextCursor)))
	if secondPage.Code != http.StatusOK {
		t.Fatalf("second movement page status = %d: %s", secondPage.Code, secondPage.Body.String())
	}
	var secondBody struct {
		Data []dto.StockMovement `json:"data"`
	}
	if err := json.Unmarshal(secondPage.Body.Bytes(), &secondBody); err != nil {
		t.Fatalf("decode second movement page: %v", err)
	}
	if len(secondBody.Data) != 3 || secondBody.Data[0].ID == firstBody.Data[0].ID {
		t.Fatalf("second page has %d movements and starts with id %d", len(secondBody.Data), secondBody.Data[0].ID)
	}

	globalList := listRequest(fmt.Sprintf("/api/v1/movements?product_id=%d&type=out&limit=100", productID))
	if globalList.Code != http.StatusOK {
		t.Fatalf("global movement list status = %d: %s", globalList.Code, globalList.Body.String())
	}
	var globalBody struct {
		Data []dto.StockMovement `json:"data"`
	}
	if err := json.Unmarshal(globalList.Body.Bytes(), &globalBody); err != nil {
		t.Fatalf("decode global movement list: %v", err)
	}
	if len(globalBody.Data) != 10 {
		t.Errorf("global outflow list has %d movements, want 10", len(globalBody.Data))
	}
}
