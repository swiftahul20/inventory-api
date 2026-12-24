package repository

import (
	"context"
	"errors"

	"inventory-api/internal/database"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

var (
	ErrNotFound = errors.New("resource not found")
	ErrConflict = errors.New("resource conflicts with existing data")
)

type CategoryRepository interface {
	List(context.Context) ([]database.Category, error)
	Get(context.Context, int64) (database.Category, error)
	Create(context.Context, string, string) (database.Category, error)
	Update(context.Context, int64, string, string) (database.Category, error)
	Delete(context.Context, int64) error
}

type SupplierRepository interface {
	List(context.Context) ([]database.Supplier, error)
	Get(context.Context, int64) (database.Supplier, error)
	Create(context.Context, string, string, string, string) (database.Supplier, error)
	Update(context.Context, int64, string, string, string, string) (database.Supplier, error)
	Delete(context.Context, int64) error
}

type categoryRepository struct {
	queries *database.Queries
}

type supplierRepository struct {
	queries *database.Queries
}

func NewCategoryRepository(db database.DBTX) CategoryRepository {
	return &categoryRepository{queries: database.New(db)}
}

func NewSupplierRepository(db database.DBTX) SupplierRepository {
	return &supplierRepository{queries: database.New(db)}
}

func (r *categoryRepository) List(ctx context.Context) ([]database.Category, error) {
	return r.queries.ListCategories(ctx)
}

func (r *categoryRepository) Get(ctx context.Context, id int64) (database.Category, error) {
	value, err := r.queries.GetCategory(ctx, id)
	return value, mapRepositoryError(err)
}

func (r *categoryRepository) Create(ctx context.Context, name, description string) (database.Category, error) {
	value, err := r.queries.CreateCategory(ctx, database.CreateCategoryParams{Name: name, Description: description})
	return value, mapRepositoryError(err)
}

func (r *categoryRepository) Update(ctx context.Context, id int64, name, description string) (database.Category, error) {
	value, err := r.queries.UpdateCategory(ctx, database.UpdateCategoryParams{ID: id, Name: name, Description: description})
	return value, mapRepositoryError(err)
}

func (r *categoryRepository) Delete(ctx context.Context, id int64) error {
	rows, err := r.queries.DeleteCategory(ctx, id)
	if err != nil {
		return mapRepositoryError(err)
	}
	if rows == 0 {
		return ErrNotFound
	}
	return nil
}

func (r *supplierRepository) List(ctx context.Context) ([]database.Supplier, error) {
	return r.queries.ListSuppliers(ctx)
}

func (r *supplierRepository) Get(ctx context.Context, id int64) (database.Supplier, error) {
	value, err := r.queries.GetSupplier(ctx, id)
	return value, mapRepositoryError(err)
}

func (r *supplierRepository) Create(ctx context.Context, name, contactName, email, phone string) (database.Supplier, error) {
	value, err := r.queries.CreateSupplier(ctx, database.CreateSupplierParams{
		Name: name, ContactName: contactName, Email: email, Phone: phone,
	})
	return value, mapRepositoryError(err)
}

func (r *supplierRepository) Update(ctx context.Context, id int64, name, contactName, email, phone string) (database.Supplier, error) {
	value, err := r.queries.UpdateSupplier(ctx, database.UpdateSupplierParams{
		ID: id, Name: name, ContactName: contactName, Email: email, Phone: phone,
	})
	return value, mapRepositoryError(err)
}

func (r *supplierRepository) Delete(ctx context.Context, id int64) error {
	rows, err := r.queries.DeleteSupplier(ctx, id)
	if err != nil {
		return mapRepositoryError(err)
	}
	if rows == 0 {
		return ErrNotFound
	}
	return nil
}

func mapRepositoryError(err error) error {
	if err == nil {
		return nil
	}
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrNotFound
	}
	var postgresError *pgconn.PgError
	if errors.As(err, &postgresError) {
		switch postgresError.Code {
		case "23505", "23503":
			return ErrConflict
		}
	}
	return err
}
