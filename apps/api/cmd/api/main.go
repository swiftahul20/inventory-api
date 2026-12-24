package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"inventory-api/internal/config"
	"inventory-api/internal/database"
	"inventory-api/internal/handler"
	"inventory-api/internal/middleware"
	"inventory-api/internal/repository"
	"inventory-api/internal/service"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	cfg, err := config.Load()
	if err != nil {
		logger.Error("configuration error", "error", err)
		os.Exit(1)
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	pool, err := database.NewPool(ctx, cfg.DatabaseURL)
	if err != nil {
		logger.Error("database connection failed", "error", err)
		os.Exit(1)
	}
	defer pool.Close()

	router := middleware.NewRouter(cfg.CORSAllowedOrigin, logger)
	registerRoutes(router, pool, cfg)

	server := &http.Server{
		Addr:              ":" + cfg.HTTPPort,
		Handler:           http.MaxBytesHandler(router, handler.MaxRequestBodyBytes),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	shutdown := make(chan os.Signal, 1)
	signal.Notify(shutdown, syscall.SIGINT, syscall.SIGTERM)
	go func() {
		<-shutdown
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		if err := server.Shutdown(ctx); err != nil {
			logger.Error("graceful shutdown failed", "error", err)
		}
	}()

	logger.Info("API listening", "address", server.Addr)
	if err := server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		logger.Error("server failed", "error", err)
		os.Exit(1)
	}
}

func registerRoutes(router chi.Router, pool *pgxpool.Pool, cfg config.Config) {
	router.Get("/health", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		if err := pool.Ping(ctx); err != nil {
			handler.WriteError(w, http.StatusServiceUnavailable, "INTERNAL_ERROR", "Database unavailable", nil)
			return
		}
		handler.WriteJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})

	router.Route("/api/v1", func(r chi.Router) {
		r.Get("/", func(w http.ResponseWriter, r *http.Request) {
			handler.WriteJSON(w, http.StatusOK, map[string]string{"name": "inventory-api", "version": "v1"})
		})

		userRepository := repository.NewUserRepository(pool)
		authService := service.NewAuthService(userRepository)
		authHandler := handler.NewAuthHandler(authService, cfg.JWTSecret, cfg.JWTExpiration)
		loginLimiter := middleware.NewLoginRateLimiter(5, time.Minute)

		r.With(loginLimiter.Middleware).Post("/auth/login", authHandler.Login)
		r.With(middleware.Authenticate(cfg.JWTSecret)).Get("/auth/me", authHandler.Me)

		auth := middleware.Authenticate(cfg.JWTSecret)
		admin := middleware.RequireRole("admin")
		categoryHandler := handler.NewCategoryHandler(service.NewCategoryService(repository.NewCategoryRepository(pool)))
		supplierHandler := handler.NewSupplierHandler(service.NewSupplierService(repository.NewSupplierRepository(pool)))
		productHandler := handler.NewProductHandler(service.NewProductService(repository.NewProductRepository(pool)))
		movementHandler := handler.NewStockMovementHandler(service.NewStockMovementService(repository.NewStockMovementRepository(pool)))
		dashboardHandler := handler.NewDashboardHandler(service.NewDashboardService(repository.NewDashboardRepository(pool)))

		r.With(auth).Get("/categories", categoryHandler.List)
		r.With(auth).Get("/categories/{id}", categoryHandler.Get)
		r.With(auth, admin).Post("/categories", categoryHandler.Create)
		r.With(auth, admin).Put("/categories/{id}", categoryHandler.Update)
		r.With(auth, admin).Delete("/categories/{id}", categoryHandler.Delete)

		r.With(auth).Get("/suppliers", supplierHandler.List)
		r.With(auth).Get("/suppliers/{id}", supplierHandler.Get)
		r.With(auth, admin).Post("/suppliers", supplierHandler.Create)
		r.With(auth, admin).Put("/suppliers/{id}", supplierHandler.Update)
		r.With(auth, admin).Delete("/suppliers/{id}", supplierHandler.Delete)

		r.With(auth).Get("/products", productHandler.List)
		r.With(auth).Get("/dashboard/summary", dashboardHandler.Summary)
		r.With(auth).Get("/movements", movementHandler.List)
		r.With(auth).Post("/products/{id}/movements", movementHandler.Create)
		r.With(auth).Get("/products/{id}/movements", movementHandler.ListForProduct)
		r.With(auth).Get("/products/{id}", productHandler.Get)
		r.With(auth, admin).Post("/products", productHandler.Create)
		r.With(auth, admin).Put("/products/{id}", productHandler.Update)
		r.With(auth, admin).Delete("/products/{id}", productHandler.Delete)
	})
}
