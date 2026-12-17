package repository

import (
	"context"
	"errors"
	"log/slog"
	"time"

	"inventory-api/internal/database"
	"inventory-api/internal/dto"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	dashboardRecentMovementLimit = 10
	dashboardLowStockLimit       = 10
)

type DashboardRepository interface {
	GetSummary(context.Context, int32) (dto.DashboardSummary, error)
}

type dashboardRepository struct {
	pool *pgxpool.Pool
}

func NewDashboardRepository(pool *pgxpool.Pool) DashboardRepository {
	return &dashboardRepository{pool: pool}
}

func (r *dashboardRepository) GetSummary(ctx context.Context, days int32) (dto.DashboardSummary, error) {
	tx, err := r.pool.BeginTx(ctx, pgx.TxOptions{
		IsoLevel:   pgx.RepeatableRead,
		AccessMode: pgx.ReadOnly,
	})
	if err != nil {
		return dto.DashboardSummary{}, err
	}
	committed := false
	defer func() {
		if !committed {
			if err := tx.Rollback(context.Background()); err != nil && !errors.Is(err, pgx.ErrTxClosed) {
				slog.Error("dashboard read transaction rollback failed", "error", err)
			}
		}
	}()

	queries := database.New(tx)
	summary, err := queries.GetDashboardSummary(ctx)
	if err != nil {
		return dto.DashboardSummary{}, err
	}
	recentRows, err := queries.ListDashboardRecentMovements(ctx, dashboardRecentMovementLimit)
	if err != nil {
		return dto.DashboardSummary{}, err
	}
	dayRows, err := queries.ListDashboardMovementCountsByDay(ctx, days)
	if err != nil {
		return dto.DashboardSummary{}, err
	}
	lowStockRows, err := queries.ListDashboardLowStockProducts(ctx, dashboardLowStockLimit)
	if err != nil {
		return dto.DashboardSummary{}, err
	}
	if err := tx.Commit(ctx); err != nil {
		return dto.DashboardSummary{}, err
	}
	committed = true

	result := dto.DashboardSummary{
		TotalProducts:       summary.TotalProducts,
		TotalStockUnits:     summary.TotalStockUnits,
		LowStockCount:       summary.LowStockCount,
		TotalInventoryValue: summary.TotalInventoryValue,
		RecentMovements:     make([]dto.DashboardMovement, 0, len(recentRows)),
		MovementCountsByDay: make([]dto.DashboardDayCount, 0, len(dayRows)),
		LowStockProducts:    make([]dto.DashboardLowStockRow, 0, len(lowStockRows)),
	}
	for _, row := range recentRows {
		result.RecentMovements = append(result.RecentMovements, dto.DashboardMovement{
			ID: row.ID, ProductID: row.ProductID, ProductSKU: row.ProductSku,
			ProductName: row.ProductName, Type: row.MovementType, Quantity: row.Quantity,
			Reason: row.Reason, CreatedAt: row.CreatedAt.Time,
		})
	}
	for _, row := range dayRows {
		result.MovementCountsByDay = append(result.MovementCountsByDay, dto.DashboardDayCount{
			Date: row.MovementDate.Time.Format(time.DateOnly), Count: row.MovementCount,
		})
	}
	for _, row := range lowStockRows {
		result.LowStockProducts = append(result.LowStockProducts, dto.DashboardLowStockRow{
			ID: row.ID, SKU: row.Sku, Name: row.Name,
			StockQuantity: row.StockQuantity, MinStock: row.MinStock,
		})
	}
	return result, nil
}
