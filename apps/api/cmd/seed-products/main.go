package main

import (
	"context"
	"flag"
	"fmt"
	"log"
	"time"

	"inventory-api/internal/config"
	"inventory-api/internal/database"

	"github.com/jackc/pgx/v5"
)

func main() {
	count := flag.Int64("count", 1_000_000, "number of products to insert")
	flag.Parse()
	if *count < 1 {
		log.Fatal("count must be positive")
	}

	cfg, err := config.Load()
	if err != nil {
		log.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Minute)
	defer cancel()
	pool, err := database.NewPool(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatal(err)
	}
	defer pool.Close()

	var categoryID, supplierID int64
	if err := pool.QueryRow(ctx, `
		INSERT INTO categories (name, description)
		VALUES ('Seed category', 'Created by the product benchmark seeder')
		ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
		RETURNING id`).Scan(&categoryID); err != nil {
		log.Fatal(err)
	}
	if err := pool.QueryRow(ctx, `
		INSERT INTO suppliers (name, contact_name, email, phone)
		VALUES ('Seed supplier', 'Seed contact', 'seed@example.com', '')
		ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
		RETURNING id`).Scan(&supplierID); err != nil {
		log.Fatal(err)
	}

	source := &productSource{
		count:      *count,
		prefix:     fmt.Sprintf("SEED-%d", time.Now().UTC().Unix()),
		categoryID: categoryID,
		supplierID: supplierID,
		baseTime:   time.Now().UTC().AddDate(-3, 0, 0),
	}
	started := time.Now()
	tx, err := pool.Begin(ctx)
	if err != nil {
		log.Fatal(err)
	}
	inserted, err := tx.CopyFrom(ctx, pgx.Identifier{"products"}, []string{
		"sku", "name", "category_id", "supplier_id", "price", "stock_quantity",
		"min_stock", "created_at", "updated_at",
	}, source)
	if err != nil {
		log.Fatal(err)
	}
	if inserted != *count {
		log.Fatalf("inserted %d products, expected %d", inserted, *count)
	}
	if _, err := tx.Exec(ctx, `
		UPDATE products
		SET stock_quantity = right(sku, 8)::bigint % 500
		WHERE sku LIKE $1 || '-%'`, source.prefix); err != nil {
		log.Fatal(err)
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO stock_movements (product_id, movement_type, quantity, reason)
		SELECT id, 'adjustment', stock_quantity, 'Opening balance recorded by the product seeder'
		FROM products
		WHERE sku LIKE $1 || '-%' AND stock_quantity > 0`, source.prefix); err != nil {
		log.Fatal(err)
	}
	if err := tx.Commit(ctx); err != nil {
		log.Fatal(err)
	}
	fmt.Printf("inserted %d products in %s\n", inserted, time.Since(started).Round(time.Millisecond))
}

type productSource struct {
	count      int64
	index      int64
	prefix     string
	categoryID int64
	supplierID int64
	baseTime   time.Time
}

func (s *productSource) Next() bool {
	return s.index < s.count
}

func (s *productSource) Values() ([]any, error) {
	index := s.index
	s.index++
	createdAt := s.baseTime.Add(time.Duration(index%1_000_000) * time.Minute)
	return []any{
		fmt.Sprintf("%s-%08d", s.prefix, index),
		fmt.Sprintf("Seed Product %08d", index),
		s.categoryID,
		s.supplierID,
		fmt.Sprintf("%d.%02d", 1+index%10000, index%100),
		int64(0),
		index % 25,
		createdAt,
		createdAt,
	}, nil
}

func (s *productSource) Err() error {
	return nil
}
