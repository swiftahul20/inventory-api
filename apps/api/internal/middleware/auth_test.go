package middleware

import (
	"bytes"
	"context"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestAuthenticateRejectsMissingAndExpiredTokens(t *testing.T) {
	handler := Authenticate("test-secret")(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	}))

	request := httptest.NewRequest(http.MethodGet, "/protected", nil)
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, request)
	if response.Code != http.StatusUnauthorized {
		t.Fatalf("missing token status = %d, want %d", response.Code, http.StatusUnauthorized)
	}

	expiredToken, err := GenerateToken("test-secret", -time.Minute, AuthUser{ID: 1, Email: "staff@example.com", Role: "staff"})
	if err != nil {
		t.Fatal(err)
	}
	request = httptest.NewRequest(http.MethodGet, "/protected", nil)
	request.Header.Set("Authorization", "Bearer "+expiredToken)
	response = httptest.NewRecorder()
	handler.ServeHTTP(response, request)
	if response.Code != http.StatusUnauthorized {
		t.Fatalf("expired token status = %d, want %d", response.Code, http.StatusUnauthorized)
	}
}

func TestRequireRoleRejectsStaffForAdminRoute(t *testing.T) {
	handler := RequireRole("admin")(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	}))
	request := httptest.NewRequest(http.MethodGet, "/admin", nil)
	request = requestContextWithUser(request, AuthUser{ID: 2, Role: "staff"})
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, request)
	if response.Code != http.StatusForbidden {
		t.Fatalf("staff role status = %d, want %d", response.Code, http.StatusForbidden)
	}
}

func TestRequestIDIsValidatedAndIncludedInStructuredLog(t *testing.T) {
	var logs bytes.Buffer
	router := NewRouter("http://localhost:5173", slog.New(slog.NewJSONHandler(&logs, nil)))
	router.Get("/test", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusNoContent)
	})
	request := httptest.NewRequest(http.MethodGet, "/test", nil)
	request.Header.Set("X-Request-ID", "invalid request id")
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)

	requestID := response.Header().Get("X-Request-ID")
	if requestID == "" || strings.ContainsAny(requestID, " \r\n") || requestID == "invalid request id" {
		t.Fatalf("generated request ID = %q", requestID)
	}
	if !strings.Contains(logs.String(), `"request_id":"`+requestID+`"`) {
		t.Fatalf("structured log %q does not include request ID %q", logs.String(), requestID)
	}
}

func TestCORSAllowsConfiguredOriginWithoutCredentials(t *testing.T) {
	const allowedOrigin = "https://dashboard.example.com"
	router := NewRouter(allowedOrigin, slog.New(slog.NewTextHandler(&bytes.Buffer{}, nil)))
	router.Get("/api/v1/products", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
	})
	request := httptest.NewRequest(http.MethodOptions, "/api/v1/products", nil)
	request.Header.Set("Origin", allowedOrigin)
	request.Header.Set("Access-Control-Request-Method", http.MethodGet)
	request.Header.Set("Access-Control-Request-Headers", "Authorization")
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)

	if response.Header().Get("Access-Control-Allow-Origin") != allowedOrigin {
		t.Fatalf("allow-origin = %q", response.Header().Get("Access-Control-Allow-Origin"))
	}
	if response.Header().Get("Access-Control-Allow-Credentials") != "" {
		t.Fatalf("allow-credentials = %q, want omitted for bearer-token API", response.Header().Get("Access-Control-Allow-Credentials"))
	}
}

func TestCORSRejectsUnconfiguredOrigin(t *testing.T) {
	router := NewRouter("https://dashboard.example.com", slog.New(slog.NewTextHandler(&bytes.Buffer{}, nil)))
	router.Get("/api/v1/products", func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
	})
	request := httptest.NewRequest(http.MethodGet, "/api/v1/products", nil)
	request.Header.Set("Origin", "https://untrusted.example.com")
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)

	if response.Header().Get("Access-Control-Allow-Origin") != "" {
		t.Fatalf("unconfigured origin received CORS permission %q", response.Header().Get("Access-Control-Allow-Origin"))
	}
}

func TestRecovererReturnsGenericJSONError(t *testing.T) {
	var logs bytes.Buffer
	handler := Recoverer(slog.New(slog.NewJSONHandler(&logs, nil)))(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		panic("private database detail")
	}))
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/panic", nil))

	if response.Code != http.StatusInternalServerError {
		t.Fatalf("status = %d, want %d", response.Code, http.StatusInternalServerError)
	}
	if response.Header().Get("Content-Type") != "application/json" {
		t.Fatalf("content type = %q, want application/json", response.Header().Get("Content-Type"))
	}
	if strings.Contains(response.Body.String(), "private database detail") {
		t.Fatalf("response leaked panic detail: %s", response.Body.String())
	}
	if !strings.Contains(response.Body.String(), `"code":"INTERNAL_ERROR"`) {
		t.Fatalf("response = %s, want INTERNAL_ERROR", response.Body.String())
	}
}

func requestContextWithUser(request *http.Request, user AuthUser) *http.Request {
	ctx := context.WithValue(request.Context(), UserContextKey, user)
	return request.WithContext(ctx)
}
