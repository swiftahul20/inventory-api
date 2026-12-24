package config

import (
	"strings"
	"testing"
)

func setRequiredConfig(t *testing.T) {
	t.Helper()
	t.Setenv("HTTP_PORT", "8080")
	t.Setenv("DATABASE_URL", "postgres://inventory:inventory@localhost:5432/inventory?sslmode=disable")
	t.Setenv("JWT_SECRET", "test-secret")
}

func TestLoadDefaultsToLocalFrontendOrigin(t *testing.T) {
	setRequiredConfig(t)
	t.Setenv("CORS_ALLOWED_ORIGIN", "")

	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.CORSAllowedOrigin != "http://localhost:5173" {
		t.Fatalf("CORS origin = %q, want local Vite origin", cfg.CORSAllowedOrigin)
	}
}

func TestLoadRejectsInvalidCORSOrigins(t *testing.T) {
	for _, origin := range []string{
		"*",
		"not a URL",
		"ftp://dashboard.example.com",
		"https://dashboard.example.com/path",
		"https://dashboard.example.com?",
		"https://dashboard.example.com#",
		"https://user:password@dashboard.example.com",
	} {
		t.Run(origin, func(t *testing.T) {
			setRequiredConfig(t)
			t.Setenv("CORS_ALLOWED_ORIGIN", origin)
			if _, err := Load(); err == nil || !strings.Contains(err.Error(), "CORS_ALLOWED_ORIGIN") {
				t.Fatalf("Load() error = %v, want invalid CORS_ALLOWED_ORIGIN", err)
			}
		})
	}
}

func TestLoadAcceptsExplicitFrontendOrigin(t *testing.T) {
	setRequiredConfig(t)
	t.Setenv("CORS_ALLOWED_ORIGIN", "https://dashboard.example.com")
	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.CORSAllowedOrigin != "https://dashboard.example.com" {
		t.Fatalf("CORS origin = %q", cfg.CORSAllowedOrigin)
	}
}

func TestLoadRejectsInvalidPortAndTokenLifetime(t *testing.T) {
	tests := []struct {
		name        string
		port        string
		expiration  string
		errorString string
	}{
		{name: "port too low", port: "0", expiration: "15m", errorString: "HTTP_PORT"},
		{name: "port too high", port: "65536", expiration: "15m", errorString: "HTTP_PORT"},
		{name: "invalid expiration", port: "8080", expiration: "invalid", errorString: "JWT_EXPIRATION"},
		{name: "nonpositive expiration", port: "8080", expiration: "0s", errorString: "JWT_EXPIRATION"},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			setRequiredConfig(t)
			t.Setenv("HTTP_PORT", test.port)
			t.Setenv("JWT_EXPIRATION", test.expiration)
			if _, err := Load(); err == nil || !strings.Contains(err.Error(), test.errorString) {
				t.Fatalf("Load() error = %v, want %s validation error", err, test.errorString)
			}
		})
	}
}
