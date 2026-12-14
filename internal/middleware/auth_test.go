package middleware

import (
	"context"
	"net/http"
	"net/http/httptest"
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

func requestContextWithUser(request *http.Request, user AuthUser) *http.Request {
	ctx := context.WithValue(request.Context(), UserContextKey, user)
	return request.WithContext(ctx)
}
