package repository

import (
	"context"
	"fmt"
	"strings"
	"time"

	"inventory-api/internal/database"
	"inventory-api/internal/dto"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"
)

type StockMovementRecord struct {
	ID        int64
	ProductID int64
	Type      string
	Quantity  int64
	Reason    string
	CreatedBy *int64
	CreatedAt time.Time
}

type StockMovementCursor struct {
	CreatedAt time.Time `json:"created_at"`
	ID        int64     `json:"id"`
}

type StockReconciliationRecord struct {
	ProductID        int64
	StockQuantity    int64
	MovementQuantity string
}

type StockMovementTransaction interface {
	GetProductStock(context.Context, int64) (int64, error)
	InsertMovement(context.Context, int64, string, int64, string, int64) (StockMovementRecord, error)
	UpdateProductStock(context.Context, int64, int64) error
	Commit(context.Context) error
	Rollback(context.Context) error
}

type StockMovementRepository interface {
	BeginMovement(context.Context) (StockMovementTransaction, error)
	ProductExists(context.Context, int64) (bool, error)
	ListMovements(context.Context, dto.StockMovementListQuery, *StockMovementCursor) ([]StockMovementRecord, error)
	ReconcileMovements(context.Context) ([]StockReconciliationRecord, error)
}

type stockMovementRepository struct {
	pool    *pgxpool.Pool
	queries *database.Queries
}

func NewStockMovementRepository(pool *pgxpool.Pool) StockMovementRepository {
	return &stockMovementRepository{pool: pool, queries: database.New(pool)}
}

func (r *stockMovementRepository) BeginMovement(ctx context.Context) (StockMovementTransaction, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	return &stockMovementTransaction{tx: tx, queries: database.New(tx)}, nil
}

func (r *stockMovementRepository) ProductExists(ctx context.Context, id int64) (bool, error) {
	return r.queries.ProductExists(ctx, id)
}

func (r *stockMovementRepository) ListMovements(ctx context.Context, filters dto.StockMovementListQuery, cursor *StockMovementCursor) ([]StockMovementRecord, error) {
	conditions := make([]string, 0, 5)
	args := make([]any, 0, 7)
	addArg := func(value any) string {
		args = append(args, value)
		return fmt.Sprintf("$%d", len(args))
	}

	if filters.ProductID != nil {
		conditions = append(conditions, "product_id = "+addArg(*filters.ProductID))
	}
	if filters.Type != "" {
		conditions = append(conditions, "movement_type = "+addArg(filters.Type))
	}
	if filters.From != nil {
		conditions = append(conditions, "created_at >= "+addArg(*filters.From))
	}
	if filters.To != nil {
		conditions = append(conditions, "created_at <= "+addArg(*filters.To))
	}
	if cursor != nil {
		createdAt := addArg(cursor.CreatedAt)
		id := addArg(cursor.ID)
		conditions = append(conditions, "(created_at < "+createdAt+" OR (created_at = "+createdAt+" AND id < "+id+"))")
	}
	limit := addArg(filters.Limit + 1)

	query := `SELECT id, product_id, movement_type, quantity, reason, created_by, created_at
		FROM stock_movements`
	if len(conditions) != 0 {
		query += " WHERE " + strings.Join(conditions, " AND ")
	}
	query += " ORDER BY created_at DESC, id DESC LIMIT " + limit

	rows, err := r.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	movements := make([]StockMovementRecord, 0, filters.Limit+1)
	for rows.Next() {
		var row stockMovementScan
		if err := rows.Scan(
			&row.ID, &row.ProductID, &row.Type, &row.Quantity,
			&row.Reason, &row.CreatedBy, &row.CreatedAt,
		); err != nil {
			return nil, err
		}
		movements = append(movements, row.record())
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return movements, nil
}

func (r *stockMovementRepository) ReconcileMovements(ctx context.Context) ([]StockReconciliationRecord, error) {
	rows, err := r.queries.ReconcileStockMovements(ctx)
	if err != nil {
		return nil, err
	}
	result := make([]StockReconciliationRecord, 0, len(rows))
	for _, row := range rows {
		result = append(result, StockReconciliationRecord{
			ProductID: row.ProductID, StockQuantity: row.StockQuantity,
			MovementQuantity: row.MovementQuantity,
		})
	}
	return result, nil
}

type stockMovementTransaction struct {
	tx      pgx.Tx
	queries *database.Queries
	closed  bool
}

func (t *stockMovementTransaction) GetProductStock(ctx context.Context, id int64) (int64, error) {
	row, err := t.queries.GetProductStockForUpdate(ctx, id)
	if err != nil {
		return 0, mapRepositoryError(err)
	}
	return row.StockQuantity, nil
}

func (t *stockMovementTransaction) InsertMovement(ctx context.Context, productID int64, movementType string, quantity int64, reason string, createdBy int64) (StockMovementRecord, error) {
	row, err := t.queries.InsertStockMovement(ctx, database.InsertStockMovementParams{
		ProductID: productID, MovementType: movementType, Quantity: quantity,
		Reason: reason, CreatedBy: pgtype.Int8{Int64: createdBy, Valid: true},
	})
	if err != nil {
		return StockMovementRecord{}, mapRepositoryError(err)
	}
	return StockMovementRecord{
		ID: row.ID, ProductID: row.ProductID, Type: row.MovementType,
		Quantity: row.Quantity, Reason: row.Reason,
		CreatedBy: nullableID(row.CreatedBy), CreatedAt: row.CreatedAt.Time,
	}, nil
}

func (t *stockMovementTransaction) UpdateProductStock(ctx context.Context, id, stockQuantity int64) error {
	rows, err := t.queries.UpdateProductStock(ctx, database.UpdateProductStockParams{
		ID: id, StockQuantity: stockQuantity,
	})
	if err != nil {
		return mapRepositoryError(err)
	}
	if rows == 0 {
		return ErrNotFound
	}
	return nil
}

func (t *stockMovementTransaction) Commit(ctx context.Context) error {
	err := t.tx.Commit(ctx)
	t.closed = true
	return err
}

func (t *stockMovementTransaction) Rollback(ctx context.Context) error {
	if t.closed {
		return nil
	}
	err := t.tx.Rollback(ctx)
	t.closed = true
	return err
}

type stockMovementScan struct {
	ID        int64
	ProductID int64
	Type      string
	Quantity  int64
	Reason    string
	CreatedBy pgtype.Int8
	CreatedAt pgtype.Timestamptz
}

func (r stockMovementScan) record() StockMovementRecord {
	return StockMovementRecord{
		ID: r.ID, ProductID: r.ProductID, Type: r.Type, Quantity: r.Quantity,
		Reason: r.Reason, CreatedBy: nullableID(r.CreatedBy), CreatedAt: r.CreatedAt.Time,
	}
}
