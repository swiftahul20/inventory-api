package service

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"log/slog"
	"math"
	"strings"
	"unicode/utf8"

	"inventory-api/internal/dto"
	"inventory-api/internal/repository"
)

var (
	ErrInsufficientStock     = errors.New("insufficient stock")
	ErrInvalidMovement       = errors.New("invalid stock movement")
	ErrStockOverflow         = errors.New("stock quantity exceeds supported range")
	ErrInvalidMovementCursor = errors.New("invalid stock movement cursor")
)

type StockMovementService struct {
	movements repository.StockMovementRepository
}

func NewStockMovementService(movements repository.StockMovementRepository) *StockMovementService {
	return &StockMovementService{movements: movements}
}

func (s *StockMovementService) Create(ctx context.Context, productID int64, request dto.StockMovementRequest, createdBy int64) (dto.StockMovement, error) {
	request.Type = strings.TrimSpace(request.Type)
	request.Reason = strings.TrimSpace(request.Reason)
	if productID < 1 || createdBy < 1 || utf8.RuneCountInString(request.Reason) == 0 || utf8.RuneCountInString(request.Reason) > 500 {
		return dto.StockMovement{}, ErrInvalidMovement
	}
	delta, err := movementDelta(request.Type, request.Quantity)
	if err != nil {
		return dto.StockMovement{}, err
	}

	tx, err := s.movements.BeginMovement(ctx)
	if err != nil {
		return dto.StockMovement{}, err
	}
	committed := false
	defer func() {
		if !committed {
			if err := tx.Rollback(context.Background()); err != nil {
				slog.Error("stock movement rollback failed", "error", err, "product_id", productID)
			}
		}
	}()

	stock, err := tx.GetProductStock(ctx, productID)
	if err != nil {
		return dto.StockMovement{}, err
	}
	newStock, err := applyStockDelta(stock, delta)
	if err != nil {
		return dto.StockMovement{}, err
	}
	record, err := tx.InsertMovement(ctx, productID, request.Type, delta, request.Reason, createdBy)
	if err != nil {
		return dto.StockMovement{}, err
	}
	if err := tx.UpdateProductStock(ctx, productID, newStock); err != nil {
		return dto.StockMovement{}, err
	}
	if err := tx.Commit(ctx); err != nil {
		return dto.StockMovement{}, err
	}
	committed = true
	return stockMovementDTO(record), nil
}

func (s *StockMovementService) List(ctx context.Context, query dto.StockMovementListQuery) ([]dto.StockMovement, *string, error) {
	if query.Limit < 1 || query.Limit > 100 ||
		(query.Type != "" && query.Type != "in" && query.Type != "out" && query.Type != "adjustment") ||
		(query.From != nil && query.To != nil && query.From.After(*query.To)) {
		return nil, nil, ErrInvalidMovement
	}

	var cursor *repository.StockMovementCursor
	if query.Cursor != "" {
		decoded, err := decodeMovementCursor(query.Cursor)
		if err != nil {
			return nil, nil, ErrInvalidMovementCursor
		}
		cursor = &decoded
	}
	values, err := s.movements.ListMovements(ctx, query, cursor)
	if err != nil {
		return nil, nil, err
	}
	hasMore := len(values) > query.Limit
	if hasMore {
		values = values[:query.Limit]
	}
	result := make([]dto.StockMovement, 0, len(values))
	for _, value := range values {
		result = append(result, stockMovementDTO(value))
	}
	var nextCursor *string
	if hasMore && len(values) > 0 {
		encoded, err := encodeMovementCursor(values[len(values)-1])
		if err != nil {
			return nil, nil, err
		}
		nextCursor = &encoded
	}
	return result, nextCursor, nil
}

func (s *StockMovementService) ListForProduct(ctx context.Context, productID int64, query dto.StockMovementListQuery) ([]dto.StockMovement, *string, error) {
	exists, err := s.movements.ProductExists(ctx, productID)
	if err != nil {
		return nil, nil, err
	}
	if !exists {
		return nil, nil, ErrNotFound
	}
	query.ProductID = &productID
	return s.List(ctx, query)
}

func (s *StockMovementService) Reconcile(ctx context.Context) ([]repository.StockReconciliationRecord, error) {
	return s.movements.ReconcileMovements(ctx)
}

func movementDelta(movementType string, quantity int64) (int64, error) {
	switch movementType {
	case "in":
		if quantity <= 0 {
			return 0, ErrInvalidMovement
		}
		return quantity, nil
	case "out":
		if quantity <= 0 {
			return 0, ErrInvalidMovement
		}
		return -quantity, nil
	case "adjustment":
		if quantity == 0 {
			return 0, ErrInvalidMovement
		}
		return quantity, nil
	default:
		return 0, ErrInvalidMovement
	}
}

func applyStockDelta(stock, delta int64) (int64, error) {
	if stock < 0 || (delta > 0 && stock > math.MaxInt64-delta) {
		return 0, ErrStockOverflow
	}
	if delta < 0 && delta < -stock {
		return 0, ErrInsufficientStock
	}
	return stock + delta, nil
}

func stockMovementDTO(value repository.StockMovementRecord) dto.StockMovement {
	return dto.StockMovement{
		ID: value.ID, ProductID: value.ProductID, Type: value.Type,
		Quantity: value.Quantity, Reason: value.Reason,
		CreatedBy: value.CreatedBy, CreatedAt: value.CreatedAt,
	}
}

func encodeMovementCursor(movement repository.StockMovementRecord) (string, error) {
	payload, err := json.Marshal(repository.StockMovementCursor{
		CreatedAt: movement.CreatedAt, ID: movement.ID,
	})
	if err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(payload), nil
}

func decodeMovementCursor(encoded string) (repository.StockMovementCursor, error) {
	payload, err := base64.RawURLEncoding.DecodeString(encoded)
	if err != nil {
		return repository.StockMovementCursor{}, ErrInvalidMovementCursor
	}
	var cursor repository.StockMovementCursor
	if err := json.Unmarshal(payload, &cursor); err != nil || cursor.ID < 1 || cursor.CreatedAt.IsZero() {
		return repository.StockMovementCursor{}, ErrInvalidMovementCursor
	}
	return cursor, nil
}
