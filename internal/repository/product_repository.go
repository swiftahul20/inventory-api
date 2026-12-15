package repository

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"inventory-api/internal/database"
	"inventory-api/internal/dto"

	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"
)

type ProductRecord struct {
	ID            int64
	SKU           string
	Name          string
	CategoryID    *int64
	SupplierID    *int64
	Price         string
	StockQuantity int64
	MinStock      int64
	CreatedAt     time.Time
	UpdatedAt     time.Time
}

type ProductCursor struct {
	Sort      string `json:"sort"`
	Direction string `json:"direction"`
	Value     string `json:"value"`
	ID        int64  `json:"id"`
}

type ProductRepository interface {
	List(context.Context, dto.ProductListQuery, *ProductCursor) ([]ProductRecord, error)
	Get(context.Context, int64) (ProductRecord, error)
	Create(context.Context, dto.ProductRequest) (ProductRecord, error)
	Update(context.Context, int64, dto.ProductRequest) (ProductRecord, error)
	SoftDelete(context.Context, int64) error
}

type productRepository struct {
	pool    *pgxpool.Pool
	queries *database.Queries
}

func NewProductRepository(pool *pgxpool.Pool) ProductRepository {
	return &productRepository{pool: pool, queries: database.New(pool)}
}

func (r *productRepository) List(ctx context.Context, filters dto.ProductListQuery, cursor *ProductCursor) ([]ProductRecord, error) {
	sortColumn, valueType, ok := productSort(filters.Sort)
	if !ok {
		return nil, fmt.Errorf("unsupported product sort: %s", filters.Sort)
	}
	direction := strings.ToUpper(filters.Direction)
	comparison := ">"
	if direction == "DESC" {
		comparison = "<"
	} else if direction != "ASC" {
		return nil, fmt.Errorf("unsupported product sort direction: %s", filters.Direction)
	}

	var conditions []string
	var args []any
	addArg := func(value any) string {
		args = append(args, value)
		return fmt.Sprintf("$%d", len(args))
	}

	conditions = append(conditions, "deleted_at IS NULL")
	if filters.Search != "" {
		placeholder := addArg("%" + escapeLike(filters.Search) + "%")
		conditions = append(conditions, "lower(name || ' ' || sku) LIKE lower("+placeholder+")")
	}
	if filters.CategoryID != nil {
		conditions = append(conditions, "category_id = "+addArg(*filters.CategoryID))
	}
	if filters.SupplierID != nil {
		conditions = append(conditions, "supplier_id = "+addArg(*filters.SupplierID))
	}
	if filters.LowStock {
		conditions = append(conditions, "stock_quantity <= min_stock")
	}
	if cursor != nil {
		valuePlaceholder := addArg(cursor.Value)
		idPlaceholder := addArg(cursor.ID)
		castValue := valuePlaceholder + "::" + valueType
		conditions = append(conditions, "("+sortColumn+" "+comparison+" "+castValue+" OR ("+sortColumn+" = "+castValue+" AND id "+comparison+" "+idPlaceholder+"))")
	}
	limitPlaceholder := addArg(filters.Limit + 1)

	query := `SELECT id, sku, name, category_id, supplier_id, price::text,
		stock_quantity, min_stock, created_at, updated_at
		FROM products
		WHERE ` + strings.Join(conditions, " AND ") + `
		ORDER BY ` + sortColumn + ` ` + direction + `, id ` + direction + `
		LIMIT ` + limitPlaceholder

	rows, err := r.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	products := make([]ProductRecord, 0, filters.Limit+1)
	for rows.Next() {
		var row productScan
		if err := rows.Scan(
			&row.ID, &row.SKU, &row.Name, &row.CategoryID, &row.SupplierID,
			&row.Price, &row.StockQuantity, &row.MinStock, &row.CreatedAt, &row.UpdatedAt,
		); err != nil {
			return nil, err
		}
		products = append(products, row.record())
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return products, nil
}

func (r *productRepository) Get(ctx context.Context, id int64) (ProductRecord, error) {
	row, err := r.queries.GetProduct(ctx, id)
	if err != nil {
		return ProductRecord{}, mapRepositoryError(err)
	}
	return ProductRecord{
		ID: row.ID, SKU: row.Sku, Name: row.Name,
		CategoryID: nullableID(row.CategoryID), SupplierID: nullableID(row.SupplierID),
		Price: row.Price, StockQuantity: row.StockQuantity, MinStock: row.MinStock,
		CreatedAt: row.CreatedAt.Time, UpdatedAt: row.UpdatedAt.Time,
	}, nil
}

func (r *productRepository) Create(ctx context.Context, request dto.ProductRequest) (ProductRecord, error) {
	price, err := numericValue(request.Price)
	if err != nil {
		return ProductRecord{}, err
	}
	row, err := r.queries.CreateProduct(ctx, database.CreateProductParams{
		Sku: request.SKU, Name: request.Name,
		CategoryID: nullableIDValue(request.CategoryID), SupplierID: nullableIDValue(request.SupplierID),
		Price: price, MinStock: request.MinStock,
	})
	if err != nil {
		return ProductRecord{}, mapRepositoryError(err)
	}
	return ProductRecord{
		ID: row.ID, SKU: row.Sku, Name: row.Name,
		CategoryID: nullableID(row.CategoryID), SupplierID: nullableID(row.SupplierID),
		Price: row.Price, StockQuantity: row.StockQuantity, MinStock: row.MinStock,
		CreatedAt: row.CreatedAt.Time, UpdatedAt: row.UpdatedAt.Time,
	}, nil
}

func (r *productRepository) Update(ctx context.Context, id int64, request dto.ProductRequest) (ProductRecord, error) {
	price, err := numericValue(request.Price)
	if err != nil {
		return ProductRecord{}, err
	}
	row, err := r.queries.UpdateProduct(ctx, database.UpdateProductParams{
		Sku: request.SKU, Name: request.Name,
		CategoryID: nullableIDValue(request.CategoryID), SupplierID: nullableIDValue(request.SupplierID),
		Price: price, MinStock: request.MinStock, ID: id,
	})
	if err != nil {
		return ProductRecord{}, mapRepositoryError(err)
	}
	return ProductRecord{
		ID: row.ID, SKU: row.Sku, Name: row.Name,
		CategoryID: nullableID(row.CategoryID), SupplierID: nullableID(row.SupplierID),
		Price: row.Price, StockQuantity: row.StockQuantity, MinStock: row.MinStock,
		CreatedAt: row.CreatedAt.Time, UpdatedAt: row.UpdatedAt.Time,
	}, nil
}

func (r *productRepository) SoftDelete(ctx context.Context, id int64) error {
	rows, err := r.queries.SoftDeleteProduct(ctx, id)
	if err != nil {
		return mapRepositoryError(err)
	}
	if rows == 0 {
		return ErrNotFound
	}
	return nil
}

type productScan struct {
	ID            int64
	SKU           string
	Name          string
	CategoryID    pgtype.Int8
	SupplierID    pgtype.Int8
	Price         string
	StockQuantity int64
	MinStock      int64
	CreatedAt     pgtype.Timestamptz
	UpdatedAt     pgtype.Timestamptz
}

func (r productScan) record() ProductRecord {
	return ProductRecord{
		ID: r.ID, SKU: r.SKU, Name: r.Name,
		CategoryID: nullableID(r.CategoryID), SupplierID: nullableID(r.SupplierID),
		Price: r.Price, StockQuantity: r.StockQuantity, MinStock: r.MinStock,
		CreatedAt: r.CreatedAt.Time, UpdatedAt: r.UpdatedAt.Time,
	}
}

func productSort(sort string) (column, valueType string, ok bool) {
	switch sort {
	case "created_at":
		return "created_at", "timestamptz", true
	case "name":
		return "lower(name)", "text", true
	case "sku":
		return "lower(sku)", "text", true
	case "price":
		return "price", "numeric", true
	default:
		return "", "", false
	}
}

func escapeLike(value string) string {
	value = strings.ReplaceAll(value, `\`, `\\`)
	value = strings.ReplaceAll(value, `%`, `\%`)
	return strings.ReplaceAll(value, `_`, `\_`)
}

func nullableID(value pgtype.Int8) *int64 {
	if !value.Valid {
		return nil
	}
	id := value.Int64
	return &id
}

func nullableIDValue(value *int64) pgtype.Int8 {
	if value == nil {
		return pgtype.Int8{}
	}
	return pgtype.Int8{Int64: *value, Valid: true}
}

func numericValue(value string) (pgtype.Numeric, error) {
	var number pgtype.Numeric
	if err := number.Scan(value); err != nil {
		return pgtype.Numeric{}, err
	}
	if !number.Valid {
		return pgtype.Numeric{}, errors.New("invalid numeric value")
	}
	return number, nil
}
