package service

import (
	"context"
	"errors"
	"testing"
	"time"

	"inventory-api/internal/dto"
	"inventory-api/internal/repository"
)

type productRepositoryStub struct {
	products []repository.ProductRecord
	cursor   *repository.ProductCursor
	err      error
}

func (r *productRepositoryStub) List(_ context.Context, _ dto.ProductListQuery, cursor *repository.ProductCursor) ([]repository.ProductRecord, error) {
	r.cursor = cursor
	return r.products, r.err
}

func (r *productRepositoryStub) Get(context.Context, int64) (repository.ProductRecord, error) {
	return repository.ProductRecord{}, r.err
}
func (r *productRepositoryStub) Create(context.Context, dto.ProductRequest) (repository.ProductRecord, error) {
	return repository.ProductRecord{}, r.err
}
func (r *productRepositoryStub) Update(context.Context, int64, dto.ProductRequest) (repository.ProductRecord, error) {
	return repository.ProductRecord{}, r.err
}
func (r *productRepositoryStub) SoftDelete(context.Context, int64) error {
	return r.err
}

func TestProductListCreatesAndConsumesKeysetCursor(t *testing.T) {
	now := time.Date(2026, 12, 14, 0, 0, 0, 0, time.UTC)
	repositoryStub := &productRepositoryStub{products: []repository.ProductRecord{
		{ID: 8, SKU: "SKU-8", Name: "Item 8", Price: "8.00", CreatedAt: now},
		{ID: 7, SKU: "SKU-7", Name: "Item 7", Price: "7.00", CreatedAt: now.Add(-time.Minute)},
		{ID: 6, SKU: "SKU-6", Name: "Item 6", Price: "6.00", CreatedAt: now.Add(-2 * time.Minute)},
	}}
	productService := NewProductService(repositoryStub)
	query := dto.ProductListQuery{Sort: "created_at", Direction: "desc", Limit: 2}

	products, nextCursor, err := productService.List(context.Background(), query)
	if err != nil {
		t.Fatal(err)
	}
	if len(products) != 2 || nextCursor == nil {
		t.Fatalf("got %d products and cursor %v, want 2 products and cursor", len(products), nextCursor)
	}

	query.Cursor = *nextCursor
	if _, _, err := productService.List(context.Background(), query); err != nil {
		t.Fatal(err)
	}
	if repositoryStub.cursor == nil || repositoryStub.cursor.ID != products[1].ID {
		t.Fatalf("cursor passed to repository = %+v, want ID %d", repositoryStub.cursor, products[1].ID)
	}
}

func TestProductListRejectsInvalidCursorAndPropagatesRepositoryError(t *testing.T) {
	repositoryStub := &productRepositoryStub{products: []repository.ProductRecord{{ID: 1, Price: "1.00"}}}
	productService := NewProductService(repositoryStub)
	query := dto.ProductListQuery{Sort: "price", Direction: "asc", Limit: 1, Cursor: "not-a-cursor"}
	if _, _, err := productService.List(context.Background(), query); !errors.Is(err, ErrInvalidCursor) {
		t.Fatalf("error = %v, want ErrInvalidCursor", err)
	}

	repositoryStub.err = errors.New("database unavailable")
	query.Cursor = ""
	if _, _, err := productService.List(context.Background(), query); err == nil || errors.Is(err, ErrInvalidCursor) {
		t.Fatalf("error = %v, want repository error", err)
	}
}
