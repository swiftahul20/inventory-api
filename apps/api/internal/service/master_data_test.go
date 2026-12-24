package service

import (
	"context"
	"errors"
	"testing"
	"time"

	"inventory-api/internal/database"
	"inventory-api/internal/dto"
	"inventory-api/internal/repository"

	"github.com/jackc/pgx/v5/pgtype"
)

type categoryRepositoryStub struct {
	categories []database.Category
	category   database.Category
	err        error
}

func (r *categoryRepositoryStub) List(context.Context) ([]database.Category, error) {
	return r.categories, r.err
}
func (r *categoryRepositoryStub) Get(context.Context, int64) (database.Category, error) {
	return r.category, r.err
}
func (r *categoryRepositoryStub) Create(context.Context, string, string) (database.Category, error) {
	return r.category, r.err
}
func (r *categoryRepositoryStub) Update(context.Context, int64, string, string) (database.Category, error) {
	return r.category, r.err
}
func (r *categoryRepositoryStub) Delete(context.Context, int64) error {
	return r.err
}

type supplierRepositoryStub struct {
	suppliers []database.Supplier
	supplier  database.Supplier
	err       error
}

func (r *supplierRepositoryStub) List(context.Context) ([]database.Supplier, error) {
	return r.suppliers, r.err
}
func (r *supplierRepositoryStub) Get(context.Context, int64) (database.Supplier, error) {
	return r.supplier, r.err
}
func (r *supplierRepositoryStub) Create(context.Context, string, string, string, string) (database.Supplier, error) {
	return r.supplier, r.err
}
func (r *supplierRepositoryStub) Update(context.Context, int64, string, string, string, string) (database.Supplier, error) {
	return r.supplier, r.err
}
func (r *supplierRepositoryStub) Delete(context.Context, int64) error {
	return r.err
}

func TestCategoryServiceMapsRecordAndReturnsConflict(t *testing.T) {
	now := time.Now().UTC()
	repositoryStub := &categoryRepositoryStub{
		category: database.Category{
			ID: 7, Name: "Tools", Description: "Hand tools",
			CreatedAt: pgtype.Timestamptz{Time: now, Valid: true},
			UpdatedAt: pgtype.Timestamptz{Time: now, Valid: true},
		},
	}
	service := NewCategoryService(repositoryStub)
	category, err := service.Create(context.Background(), dto.CategoryRequest{Name: "Tools", Description: "Hand tools"})
	if err != nil {
		t.Fatal(err)
	}
	if category.ID != 7 || category.Name != "Tools" || !category.CreatedAt.Equal(now) {
		t.Fatalf("unexpected category mapping: %+v", category)
	}

	repositoryStub.err = repository.ErrConflict
	if _, err := service.Create(context.Background(), dto.CategoryRequest{Name: "Tools"}); !errors.Is(err, ErrConflict) {
		t.Fatalf("error = %v, want ErrConflict", err)
	}
}

func TestSupplierServiceMapsRecordAndNotFound(t *testing.T) {
	now := time.Now().UTC()
	repositoryStub := &supplierRepositoryStub{
		supplier: database.Supplier{
			ID: 9, Name: "Acme", ContactName: "Sam", Email: "sam@example.com", Phone: "555-0100",
			CreatedAt: pgtype.Timestamptz{Time: now, Valid: true},
			UpdatedAt: pgtype.Timestamptz{Time: now, Valid: true},
		},
	}
	service := NewSupplierService(repositoryStub)
	supplier, err := service.Get(context.Background(), 9)
	if err != nil {
		t.Fatal(err)
	}
	if supplier.ID != 9 || supplier.Email != "sam@example.com" || supplier.ContactName != "Sam" {
		t.Fatalf("unexpected supplier mapping: %+v", supplier)
	}

	repositoryStub.err = repository.ErrNotFound
	if _, err := service.Get(context.Background(), 404); !errors.Is(err, ErrNotFound) {
		t.Fatalf("error = %v, want ErrNotFound", err)
	}
}
