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
	"os"
	"strconv"
	"testing"
	"time"

	"inventory-api/internal/config"
	"inventory-api/internal/dto"
	"inventory-api/internal/middleware"

	"github.com/jackc/pgx/v5/pgxpool"
)

func TestDashboardSummaryEndpoint(t *testing.T) {
	databaseURL := os.Getenv("INVENTORY_TEST_DATABASE_URL")
	if databaseURL == "" {
		t.Skip("set INVENTORY_TEST_DATABASE_URL to run the PostgreSQL dashboard test")
	}
	pool, err := pgxpool.New(t.Context(), databaseURL)
	if err != nil {
		t.Fatalf("connect to test database: %v", err)
	}
	t.Cleanup(pool.Close)
	if err := pool.Ping(t.Context()); err != nil {
		t.Fatalf("ping test database: %v", err)
	}
	suffix := strconv.FormatInt(time.Now().UTC().UnixNano(), 10)
	testEmail := "dashboard-test-" + suffix + "@example.invalid"
	var userID, productID int64
	if err := pool.QueryRow(t.Context(), `
		INSERT INTO users (name, email, password_hash, role)
		VALUES ('Dashboard integration test', $1, 'not-used-by-test', 'staff')
		RETURNING id`, testEmail).Scan(&userID); err != nil {
		t.Fatalf("create dashboard test user: %v", err)
	}
	if err := pool.QueryRow(t.Context(), `
		INSERT INTO products (sku, name, price, stock_quantity, min_stock)
		VALUES ($1, 'Dashboard integration low-stock product', 2.50, 0, 5)
		RETURNING id`, "DASHBOARD-TEST-"+suffix).Scan(&productID); err != nil {
		_, _ = pool.Exec(t.Context(), "DELETE FROM users WHERE id = $1", userID)
		t.Fatalf("create dashboard test product: %v", err)
	}
	t.Cleanup(func() {
		cleanupCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if _, err := pool.Exec(cleanupCtx, "DELETE FROM stock_movements WHERE product_id = $1", productID); err != nil {
			t.Errorf("delete dashboard test movements: %v", err)
		}
		if _, err := pool.Exec(cleanupCtx, "DELETE FROM products WHERE id = $1", productID); err != nil {
			t.Errorf("delete dashboard test product: %v", err)
		}
		if _, err := pool.Exec(cleanupCtx, "DELETE FROM users WHERE id = $1", userID); err != nil {
			t.Errorf("delete dashboard test user: %v", err)
		}
	})

	const jwtSecret = "phase-six-dashboard-integration-test-secret"
	router := middleware.NewRouter("*", slog.New(slog.NewTextHandler(io.Discard, nil)))
	registerRoutes(router, pool, config.Config{JWTSecret: jwtSecret})
	token, err := middleware.GenerateToken(jwtSecret, time.Hour, middleware.AuthUser{
		ID: userID, Email: testEmail, Role: "staff",
	})
	if err != nil {
		t.Fatalf("create test token: %v", err)
	}
	movementRequest := httptest.NewRequest(http.MethodPost,
		fmt.Sprintf("/api/v1/products/%d/movements", productID),
		bytes.NewBufferString(`{"type":"in","quantity":3,"reason":"Dashboard integration fixture"}`))
	movementRequest.Header.Set("Authorization", "Bearer "+token)
	movementRequest.Header.Set("Content-Type", "application/json")
	movementResponse := httptest.NewRecorder()
	router.ServeHTTP(movementResponse, movementRequest)
	if movementResponse.Code != http.StatusCreated {
		t.Fatalf("create dashboard test movement status = %d: %s", movementResponse.Code, movementResponse.Body.String())
	}
	var movementBody struct {
		Data dto.StockMovement `json:"data"`
	}
	if err := json.Unmarshal(movementResponse.Body.Bytes(), &movementBody); err != nil {
		t.Fatalf("decode dashboard test movement: %v", err)
	}

	for _, days := range []int{7, 30} {
		started := time.Now()
		request := httptest.NewRequest(http.MethodGet, "/api/v1/dashboard/summary?days="+strconv.Itoa(days), nil)
		request.Header.Set("Authorization", "Bearer "+token)
		response := httptest.NewRecorder()
		router.ServeHTTP(response, request)
		if response.Code != http.StatusOK {
			t.Fatalf("summary status for %d days = %d: %s", days, response.Code, response.Body.String())
		}
		var body struct {
			Data dto.DashboardSummary `json:"data"`
		}
		if err := json.Unmarshal(response.Body.Bytes(), &body); err != nil {
			t.Fatalf("decode %d-day summary: %v", days, err)
		}
		if len(body.Data.MovementCountsByDay) != days {
			t.Errorf("%d-day chart has %d entries", days, len(body.Data.MovementCountsByDay))
		}
		if len(body.Data.RecentMovements) > 10 {
			t.Errorf("recent movements has %d entries, maximum is 10", len(body.Data.RecentMovements))
		}
		if len(body.Data.LowStockProducts) > 10 {
			t.Errorf("low-stock list has %d entries, maximum is 10", len(body.Data.LowStockProducts))
		}
		foundRecentMovement := false
		for _, movement := range body.Data.RecentMovements {
			if movement.ID == movementBody.Data.ID {
				foundRecentMovement = true
			}
		}
		if !foundRecentMovement {
			t.Errorf("recent movements omit fixture movement %d", movementBody.Data.ID)
		}
		foundLowStockProduct := false
		for _, product := range body.Data.LowStockProducts {
			if product.ID == productID {
				foundLowStockProduct = true
			}
		}
		if !foundLowStockProduct {
			t.Errorf("low-stock products omit fixture product %d", productID)
		}
		for i, day := range body.Data.MovementCountsByDay {
			if day.Date == "" {
				t.Errorf("chart row %d has an empty date", i)
			}
			if day.Date == time.Now().UTC().Format(time.DateOnly) && day.Count < 1 {
				t.Errorf("today's movement count = %d, want at least one", day.Count)
			}
		}
		t.Logf("%d-day dashboard summary response: %s", days, time.Since(started).Round(time.Millisecond))
	}

	started := time.Now()
	cachedRequest := httptest.NewRequest(http.MethodGet, "/api/v1/dashboard/summary?days=7", nil)
	cachedRequest.Header.Set("Authorization", "Bearer "+token)
	cachedResponse := httptest.NewRecorder()
	router.ServeHTTP(cachedResponse, cachedRequest)
	if cachedResponse.Code != http.StatusOK {
		t.Fatalf("cached summary status = %d: %s", cachedResponse.Code, cachedResponse.Body.String())
	}
	t.Logf("cached 7-day dashboard summary response: %s", time.Since(started).Round(time.Millisecond))

	request := httptest.NewRequest(http.MethodGet, "/api/v1/dashboard/summary?days=14", nil)
	request.Header.Set("Authorization", "Bearer "+token)
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)
	if response.Code != http.StatusBadRequest {
		t.Errorf("unsupported chart range status = %d, want %d", response.Code, http.StatusBadRequest)
	}
}
