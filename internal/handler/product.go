package handler

import (
	"errors"
	"log/slog"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"unicode/utf8"

	"inventory-api/internal/dto"
	"inventory-api/internal/service"

	"github.com/go-playground/validator/v10"
)

var productPricePattern = regexp.MustCompile(`^\d{1,10}(\.\d{1,2})?$`)

type ProductHandler struct {
	service  *service.ProductService
	validate *validator.Validate
}

func NewProductHandler(productService *service.ProductService) *ProductHandler {
	return &ProductHandler{service: productService, validate: validator.New()}
}

func (h *ProductHandler) List(w http.ResponseWriter, r *http.Request) {
	query := dto.ProductListQuery{
		Search:    strings.TrimSpace(r.URL.Query().Get("search")),
		Sort:      r.URL.Query().Get("sort"),
		Direction: strings.ToLower(r.URL.Query().Get("direction")),
		Cursor:    r.URL.Query().Get("cursor"),
		Limit:     50,
	}
	if query.Sort == "" {
		query.Sort = "created_at"
	}
	if query.Direction == "" {
		query.Direction = "desc"
	}
	if utf8.RuneCountInString(query.Search) > 200 {
		WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Search must be 200 characters or fewer", map[string]any{"search": "max"})
		return
	}
	if query.Search != "" && len([]rune(query.Search)) < 3 {
		WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Search must contain at least 3 characters", map[string]any{"search": "min"})
		return
	}
	if len(query.Cursor) > 1024 {
		WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Cursor is too long", map[string]any{"cursor": "max"})
		return
	}
	if !validProductSort(query.Sort) {
		WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Unsupported sort field", map[string]any{"sort": "oneof=name sku price created_at"})
		return
	}
	if query.Direction != "asc" && query.Direction != "desc" {
		WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Unsupported sort direction", map[string]any{"direction": "oneof=asc desc"})
		return
	}
	if rawLimit := r.URL.Query().Get("limit"); rawLimit != "" {
		limit, err := strconv.Atoi(rawLimit)
		if err != nil || limit < 1 || limit > 100 {
			WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Limit must be between 1 and 100", map[string]any{"limit": "range"})
			return
		}
		query.Limit = limit
	}
	if rawCategoryID := r.URL.Query().Get("category_id"); rawCategoryID != "" {
		id, err := parsePositiveQueryID(rawCategoryID)
		if err != nil {
			WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid category_id", map[string]any{"category_id": "must be a positive integer"})
			return
		}
		query.CategoryID = &id
	}
	if rawSupplierID := r.URL.Query().Get("supplier_id"); rawSupplierID != "" {
		id, err := parsePositiveQueryID(rawSupplierID)
		if err != nil {
			WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid supplier_id", map[string]any{"supplier_id": "must be a positive integer"})
			return
		}
		query.SupplierID = &id
	}
	if rawLowStock := r.URL.Query().Get("low_stock"); rawLowStock != "" {
		switch rawLowStock {
		case "true":
			query.LowStock = true
		case "false":
		default:
			WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "low_stock must be true or false", map[string]any{"low_stock": "boolean"})
			return
		}
	}

	products, nextCursor, err := h.service.List(r.Context(), query)
	if err != nil {
		writeProductError(w, err)
		return
	}
	WriteJSONWithMeta(w, http.StatusOK, products, dto.ListMeta{NextCursor: nextCursor})
}

func (h *ProductHandler) Get(w http.ResponseWriter, r *http.Request) {
	id, ok := parseResourceID(w, r)
	if !ok {
		return
	}
	product, err := h.service.Get(r.Context(), id)
	if err != nil {
		writeProductError(w, err)
		return
	}
	WriteJSON(w, http.StatusOK, product)
}

func (h *ProductHandler) Create(w http.ResponseWriter, r *http.Request) {
	var request dto.ProductRequest
	if !decodeAndValidate(w, r, h.validate, &request) {
		return
	}
	normalizeProductRequest(&request)
	if err := validateProductRequest(request); err != nil {
		WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", err.Error(), map[string]any{"price": "must be a nonnegative decimal with at most 10 integer digits and 2 decimal places"})
		return
	}
	product, err := h.service.Create(r.Context(), request)
	if err != nil {
		writeProductError(w, err)
		return
	}
	WriteJSON(w, http.StatusCreated, product)
}

func (h *ProductHandler) Update(w http.ResponseWriter, r *http.Request) {
	id, ok := parseResourceID(w, r)
	if !ok {
		return
	}
	var request dto.ProductRequest
	if !decodeAndValidate(w, r, h.validate, &request) {
		return
	}
	normalizeProductRequest(&request)
	if err := validateProductRequest(request); err != nil {
		WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", err.Error(), map[string]any{"price": "must be a nonnegative decimal with at most 10 integer digits and 2 decimal places"})
		return
	}
	product, err := h.service.Update(r.Context(), id, request)
	if err != nil {
		writeProductError(w, err)
		return
	}
	WriteJSON(w, http.StatusOK, product)
}

func (h *ProductHandler) Delete(w http.ResponseWriter, r *http.Request) {
	id, ok := parseResourceID(w, r)
	if !ok {
		return
	}
	if err := h.service.Delete(r.Context(), id); err != nil {
		writeProductError(w, err)
		return
	}
	WriteJSON(w, http.StatusOK, map[string]bool{"deleted": true})
}

func normalizeProductRequest(request *dto.ProductRequest) {
	request.SKU = strings.TrimSpace(request.SKU)
	request.Name = strings.TrimSpace(request.Name)
	request.Price = strings.TrimSpace(request.Price)
}

func validateProductRequest(request dto.ProductRequest) error {
	if !productPricePattern.MatchString(request.Price) {
		return errors.New("Invalid product price")
	}
	return nil
}

func validProductSort(sort string) bool {
	switch sort {
	case "created_at", "name", "sku", "price":
		return true
	default:
		return false
	}
}

func parsePositiveQueryID(raw string) (int64, error) {
	id, err := strconv.ParseInt(raw, 10, 64)
	if err != nil || id < 1 {
		return 0, errors.New("invalid id")
	}
	return id, nil
}

func writeProductError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, service.ErrInvalidCursor):
		WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid cursor", map[string]any{"cursor": "invalid"})
	case errors.Is(err, service.ErrNotFound):
		WriteError(w, http.StatusNotFound, "NOT_FOUND", "Product not found", nil)
	case errors.Is(err, service.ErrConflict):
		WriteError(w, http.StatusConflict, "CONFLICT", "SKU or referenced category/supplier conflicts with existing data", nil)
	default:
		slog.Error("product request failed", "error", err)
		WriteError(w, http.StatusInternalServerError, "INTERNAL_ERROR", "Could not complete the request", nil)
	}
}
