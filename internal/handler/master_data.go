package handler

import (
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"reflect"
	"strconv"
	"strings"

	"inventory-api/internal/dto"
	"inventory-api/internal/service"

	"github.com/go-chi/chi/v5"
	"github.com/go-playground/validator/v10"
)

type CategoryHandler struct {
	service  *service.CategoryService
	validate *validator.Validate
}

type SupplierHandler struct {
	service  *service.SupplierService
	validate *validator.Validate
}

func NewCategoryHandler(categoryService *service.CategoryService) *CategoryHandler {
	return &CategoryHandler{service: categoryService, validate: validator.New()}
}

func NewSupplierHandler(supplierService *service.SupplierService) *SupplierHandler {
	return &SupplierHandler{service: supplierService, validate: validator.New()}
}

func (h *CategoryHandler) List(w http.ResponseWriter, r *http.Request) {
	values, err := h.service.List(r.Context())
	if err != nil {
		writeMasterDataError(w, err)
		return
	}
	WriteJSON(w, http.StatusOK, values)
}

func (h *CategoryHandler) Get(w http.ResponseWriter, r *http.Request) {
	id, ok := parseResourceID(w, r)
	if !ok {
		return
	}
	value, err := h.service.Get(r.Context(), id)
	if err != nil {
		writeMasterDataError(w, err)
		return
	}
	WriteJSON(w, http.StatusOK, value)
}

func (h *CategoryHandler) Create(w http.ResponseWriter, r *http.Request) {
	var request dto.CategoryRequest
	if !decodeAndValidate(w, r, h.validate, &request) {
		return
	}
	request.Name = strings.TrimSpace(request.Name)
	if request.Name == "" {
		WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Validation failed", map[string]any{"name": "required"})
		return
	}
	value, err := h.service.Create(r.Context(), request)
	if err != nil {
		writeMasterDataError(w, err)
		return
	}
	WriteJSON(w, http.StatusCreated, value)
}

func (h *CategoryHandler) Update(w http.ResponseWriter, r *http.Request) {
	id, ok := parseResourceID(w, r)
	if !ok {
		return
	}
	var request dto.CategoryRequest
	if !decodeAndValidate(w, r, h.validate, &request) {
		return
	}
	request.Name = strings.TrimSpace(request.Name)
	if request.Name == "" {
		WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Validation failed", map[string]any{"name": "required"})
		return
	}
	value, err := h.service.Update(r.Context(), id, request)
	if err != nil {
		writeMasterDataError(w, err)
		return
	}
	WriteJSON(w, http.StatusOK, value)
}

func (h *CategoryHandler) Delete(w http.ResponseWriter, r *http.Request) {
	id, ok := parseResourceID(w, r)
	if !ok {
		return
	}
	if err := h.service.Delete(r.Context(), id); err != nil {
		writeMasterDataError(w, err)
		return
	}
	WriteJSON(w, http.StatusOK, map[string]bool{"deleted": true})
}

func (h *SupplierHandler) List(w http.ResponseWriter, r *http.Request) {
	values, err := h.service.List(r.Context())
	if err != nil {
		writeMasterDataError(w, err)
		return
	}
	WriteJSON(w, http.StatusOK, values)
}

func (h *SupplierHandler) Get(w http.ResponseWriter, r *http.Request) {
	id, ok := parseResourceID(w, r)
	if !ok {
		return
	}
	value, err := h.service.Get(r.Context(), id)
	if err != nil {
		writeMasterDataError(w, err)
		return
	}
	WriteJSON(w, http.StatusOK, value)
}

func (h *SupplierHandler) Create(w http.ResponseWriter, r *http.Request) {
	var request dto.SupplierRequest
	if !decodeAndValidate(w, r, h.validate, &request) {
		return
	}
	request.Name = strings.TrimSpace(request.Name)
	request.Email = strings.TrimSpace(request.Email)
	if request.Name == "" {
		WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Validation failed", map[string]any{"name": "required"})
		return
	}
	value, err := h.service.Create(r.Context(), request)
	if err != nil {
		writeMasterDataError(w, err)
		return
	}
	WriteJSON(w, http.StatusCreated, value)
}

func (h *SupplierHandler) Update(w http.ResponseWriter, r *http.Request) {
	id, ok := parseResourceID(w, r)
	if !ok {
		return
	}
	var request dto.SupplierRequest
	if !decodeAndValidate(w, r, h.validate, &request) {
		return
	}
	request.Name = strings.TrimSpace(request.Name)
	request.Email = strings.TrimSpace(request.Email)
	if request.Name == "" {
		WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Validation failed", map[string]any{"name": "required"})
		return
	}
	value, err := h.service.Update(r.Context(), id, request)
	if err != nil {
		writeMasterDataError(w, err)
		return
	}
	WriteJSON(w, http.StatusOK, value)
}

func (h *SupplierHandler) Delete(w http.ResponseWriter, r *http.Request) {
	id, ok := parseResourceID(w, r)
	if !ok {
		return
	}
	if err := h.service.Delete(r.Context(), id); err != nil {
		writeMasterDataError(w, err)
		return
	}
	WriteJSON(w, http.StatusOK, map[string]bool{"deleted": true})
}

func decodeAndValidate(w http.ResponseWriter, r *http.Request, validate *validator.Validate, target any) bool {
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(target); err != nil {
		var maxBytesError *http.MaxBytesError
		if errors.As(err, &maxBytesError) {
			WriteError(w, http.StatusRequestEntityTooLarge, "REQUEST_TOO_LARGE", "Request body exceeds the allowed size", nil)
			return false
		}
		WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid JSON body", nil)
		return false
	}
	if err := decoder.Decode(new(any)); !errors.Is(err, io.EOF) {
		WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Request body must contain one JSON value", nil)
		return false
	}
	if err := validate.Struct(target); err != nil {
		validationErrors, ok := err.(validator.ValidationErrors)
		if !ok {
			WriteError(w, http.StatusInternalServerError, "INTERNAL_ERROR", "Could not validate request", nil)
			return false
		}
		details := make(map[string]any, len(validationErrors))
		valueType := reflect.TypeOf(target).Elem()
		for _, validationError := range validationErrors {
			field, found := valueType.FieldByName(validationError.StructField())
			name := strings.ToLower(validationError.StructField())
			if found {
				if jsonName := strings.Split(field.Tag.Get("json"), ",")[0]; jsonName != "" {
					name = jsonName
				}
			}
			details[name] = validationError.Tag()
		}
		WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Validation failed", details)
		return false
	}
	return true
}

func parseResourceID(w http.ResponseWriter, r *http.Request) (int64, bool) {
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil || id < 1 {
		WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid resource ID", map[string]any{"id": "must be a positive integer"})
		return 0, false
	}
	return id, true
}

func writeMasterDataError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, service.ErrNotFound):
		WriteError(w, http.StatusNotFound, "NOT_FOUND", "Resource not found", nil)
	case errors.Is(err, service.ErrConflict):
		WriteError(w, http.StatusConflict, "CONFLICT", "Resource conflicts with existing data", nil)
	default:
		slog.Error("master data request failed", "error", err)
		WriteError(w, http.StatusInternalServerError, "INTERNAL_ERROR", "Could not complete the request", nil)
	}
}
