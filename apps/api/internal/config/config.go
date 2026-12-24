package config

import (
	"fmt"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/joho/godotenv"
)

type Config struct {
	AppEnv            string
	HTTPPort          string
	DatabaseURL       string
	JWTSecret         string
	JWTExpiration     time.Duration
	CORSAllowedOrigin string
}

func Load() (Config, error) {
	if err := godotenv.Load(); err != nil && !os.IsNotExist(err) {
		return Config{}, fmt.Errorf("load .env: %w", err)
	}

	port := envOr("HTTP_PORT", "8080")
	expiration, err := time.ParseDuration(envOr("JWT_EXPIRATION", "15m"))
	if err != nil {
		return Config{}, fmt.Errorf("invalid JWT_EXPIRATION: %w", err)
	}
	if expiration <= 0 {
		return Config{}, fmt.Errorf("JWT_EXPIRATION must be positive")
	}

	cfg := Config{
		AppEnv:            envOr("APP_ENV", "development"),
		HTTPPort:          port,
		DatabaseURL:       envOr("DATABASE_URL", ""),
		JWTSecret:         envOr("JWT_SECRET", ""),
		JWTExpiration:     expiration,
		CORSAllowedOrigin: envOr("CORS_ALLOWED_ORIGIN", "http://localhost:5173"),
	}

	if cfg.DatabaseURL == "" {
		return Config{}, fmt.Errorf("DATABASE_URL is required")
	}
	if cfg.JWTSecret == "" {
		return Config{}, fmt.Errorf("JWT_SECRET is required")
	}
	portNumber, err := strconv.Atoi(port)
	if err != nil || portNumber < 1 || portNumber > 65535 {
		return Config{}, fmt.Errorf("invalid HTTP_PORT: %q", port)
	}
	if err := validateOrigin(cfg.CORSAllowedOrigin); err != nil {
		return Config{}, fmt.Errorf("invalid CORS_ALLOWED_ORIGIN: %w", err)
	}
	return cfg, nil
}

func validateOrigin(origin string) error {
	parsed, err := url.Parse(origin)
	if err != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") ||
		parsed.Host == "" || parsed.Hostname() == "" || parsed.User != nil ||
		parsed.Path != "" || parsed.RawQuery != "" || parsed.ForceQuery ||
		parsed.Fragment != "" || parsed.Opaque != "" ||
		strings.ContainsAny(origin, " \t\r\n") || strings.HasSuffix(origin, "#") {
		return fmt.Errorf("must be an absolute http(s) origin without a path")
	}
	return nil
}

func envOr(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}
