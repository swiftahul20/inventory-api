package handler

import (
	"errors"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"

	"inventory-api/internal/dto"
	"inventory-api/internal/middleware"
	"inventory-api/internal/service"

	"github.com/go-playground/validator/v10"
)

type StockMovementHandler struct {
	service  *service.StockMovementService
	validate *validator.Validate
}

func NewStockMovementHandler(movementService *service.StockMovementService) *StockMovementHandler {
	return &StockMovementHandler{service: movementService, validate: validator.New()}
}

func (h *StockMovementHandler) Create(w http.ResponseWriter, r *http.Request) {
	productID, ok := parseResourceID(w, r)
	if !ok {
		return
	}
	user, ok := r.Context().Value(middleware.UserContextKey).(middleware.AuthUser)
	if !ok || user.ID < 1 {
		WriteError(w, http.StatusUnauthorized, "UNAUTHORIZED", "Authentication required", nil)
		return
	}
	var request dto.StockMovementRequest
	if !decodeAndValidate(w, r, h.validate, &request) {
		return
	}
	movement, err := h.service.Create(r.Context(), productID, request, user.ID)
	if err != nil {
		writeStockMovementError(w, err)
		return
	}
	WriteJSON(w, http.StatusCreated, movement)
}

func (h *StockMovementHandler) ListForProduct(w http.ResponseWriter, r *http.Request) {
	productID, ok := parseResourceID(w, r)
	if !ok {
		return
	}
	query, ok := parseStockMovementQuery(w, r)
	if !ok {
		return
	}
	movements, nextCursor, err := h.service.ListForProduct(r.Context(), productID, query)
	if err != nil {
		writeStockMovementError(w, err)
		return
	}
	WriteJSONWithMeta(w, http.StatusOK, movements, dto.ListMeta{NextCursor: nextCursor})
}

func (h *StockMovementHandler) List(w http.ResponseWriter, r *http.Request) {
	query, ok := parseStockMovementQuery(w, r)
	if !ok {
		return
	}
	if rawProductID := r.URL.Query().Get("product_id"); rawProductID != "" {
		productID, err := parsePositiveQueryID(rawProductID)
		if err != nil {
			WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid product_id", map[string]any{"product_id": "must be a positive integer"})
			return
		}
		query.ProductID = &productID
	}
	movements, nextCursor, err := h.service.List(r.Context(), query)
	if err != nil {
		writeStockMovementError(w, err)
		return
	}
	WriteJSONWithMeta(w, http.StatusOK, movements, dto.ListMeta{NextCursor: nextCursor})
}

func parseStockMovementQuery(w http.ResponseWriter, r *http.Request) (dto.StockMovementListQuery, bool) {
	query := dto.StockMovementListQuery{
		Type:   strings.TrimSpace(r.URL.Query().Get("type")),
		Cursor: r.URL.Query().Get("cursor"),
		Limit:  50,
	}
	if len(query.Cursor) > 1024 {
		WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Cursor is too long", map[string]any{"cursor": "max"})
		return dto.StockMovementListQuery{}, false
	}
	if rawLimit := r.URL.Query().Get("limit"); rawLimit != "" {
		limit, err := strconv.Atoi(rawLimit)
		if err != nil || limit < 1 || limit > 100 {
			WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Limit must be between 1 and 100", map[string]any{"limit": "range"})
			return dto.StockMovementListQuery{}, false
		}
		query.Limit = limit
	}
	if query.Type != "" && query.Type != "in" && query.Type != "out" && query.Type != "adjustment" {
		WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Unsupported movement type", map[string]any{"type": "oneof=in out adjustment"})
		return dto.StockMovementListQuery{}, false
	}
	for _, filter := range []struct {
		name string
		dest **time.Time
	}{
		{name: "from", dest: &query.From},
		{name: "to", dest: &query.To},
	} {
		value := r.URL.Query().Get(filter.name)
		if value == "" {
			continue
		}
		parsed, err := time.Parse(time.RFC3339Nano, value)
		if err != nil {
			WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid "+filter.name+" timestamp", map[string]any{filter.name: "must be RFC3339"})
			return dto.StockMovementListQuery{}, false
		}
		*filter.dest = &parsed
	}
	if query.From != nil && query.To != nil && query.From.After(*query.To) {
		WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "from must not be later than to", map[string]any{"from": "must be earlier than or equal to to"})
		return dto.StockMovementListQuery{}, false
	}
	return query, true
}

func writeStockMovementError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, service.ErrInvalidMovement), errors.Is(err, service.ErrInvalidMovementCursor):
		WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid stock movement request", nil)
	case errors.Is(err, service.ErrInsufficientStock):
		WriteError(w, http.StatusConflict, "INSUFFICIENT_STOCK", "The requested movement exceeds available stock", nil)
	case errors.Is(err, service.ErrStockOverflow):
		WriteError(w, http.StatusConflict, "CONFLICT", "The resulting stock quantity exceeds the supported range", nil)
	case errors.Is(err, service.ErrNotFound):
		WriteError(w, http.StatusNotFound, "NOT_FOUND", "Product not found", nil)
	case errors.Is(err, service.ErrConflict):
		WriteError(w, http.StatusConflict, "CONFLICT", "The movement conflicts with existing data", nil)
	default:
		slog.Error("stock movement request failed", "error", err)
		WriteError(w, http.StatusInternalServerError, "INTERNAL_ERROR", "Could not complete the request", nil)
	}
}
