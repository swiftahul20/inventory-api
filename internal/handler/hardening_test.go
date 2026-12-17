package handler

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestLoginRejectsOversizedRequestBody(t *testing.T) {
	authHandler := NewAuthHandler(nil, "test-secret", time.Minute)
	body := `{"email":"` + strings.Repeat("a", int(MaxRequestBodyBytes)) + `"}`
	request := httptest.NewRequest(http.MethodPost, "/api/v1/auth/login", strings.NewReader(body))
	response := httptest.NewRecorder()
	http.MaxBytesHandler(http.HandlerFunc(authHandler.Login), MaxRequestBodyBytes).ServeHTTP(response, request)

	if response.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("status = %d, want %d: %s", response.Code, http.StatusRequestEntityTooLarge, response.Body.String())
	}
	if !strings.Contains(response.Body.String(), `"code":"REQUEST_TOO_LARGE"`) {
		t.Fatalf("response = %s, want REQUEST_TOO_LARGE", response.Body.String())
	}
}

func TestLoginRejectsUnknownFields(t *testing.T) {
	authHandler := NewAuthHandler(nil, "test-secret", time.Minute)
	request := httptest.NewRequest(http.MethodPost, "/api/v1/auth/login",
		strings.NewReader(`{"email":"admin@example.com","password":"valid-password","role":"admin"}`))
	response := httptest.NewRecorder()
	authHandler.Login(response, request)

	if response.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, want %d", response.Code, http.StatusBadRequest)
	}
	if !strings.Contains(response.Body.String(), `"code":"VALIDATION_ERROR"`) {
		t.Fatalf("response = %s, want VALIDATION_ERROR", response.Body.String())
	}
}

func TestProductInternalErrorsDoNotLeakDetails(t *testing.T) {
	response := httptest.NewRecorder()
	writeProductError(response, errors.New("database password=private-value"))

	if response.Code != http.StatusInternalServerError {
		t.Fatalf("status = %d, want %d", response.Code, http.StatusInternalServerError)
	}
	if strings.Contains(response.Body.String(), "private-value") {
		t.Fatalf("response leaked internal error: %s", response.Body.String())
	}
	if !strings.Contains(response.Body.String(), `"code":"INTERNAL_ERROR"`) {
		t.Fatalf("response = %s, want INTERNAL_ERROR", response.Body.String())
	}
}
