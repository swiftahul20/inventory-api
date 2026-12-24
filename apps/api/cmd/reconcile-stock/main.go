package main

import (
	"context"
	"fmt"
	"os"
	"time"

	"inventory-api/internal/config"
	"inventory-api/internal/database"
	"inventory-api/internal/repository"
)

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run() error {
	cfg, err := config.Load()
	if err != nil {
		return fmt.Errorf("load configuration: %w", err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()
	pool, err := database.NewPool(ctx, cfg.DatabaseURL)
	if err != nil {
		return fmt.Errorf("connect to database: %w", err)
	}
	defer pool.Close()

	discrepancies, err := repository.NewStockMovementRepository(pool).ReconcileMovements(ctx)
	if err != nil {
		return fmt.Errorf("reconcile stock movements: %w", err)
	}
	if len(discrepancies) == 0 {
		fmt.Println("All product stock balances match their movement ledger.")
		return nil
	}
	for i, discrepancy := range discrepancies {
		if i == 100 {
			break
		}
		fmt.Printf("product_id=%d stock_quantity=%d movement_quantity=%s\n",
			discrepancy.ProductID, discrepancy.StockQuantity, discrepancy.MovementQuantity)
	}
	return fmt.Errorf("found %d product stock discrepancies", len(discrepancies))
}
