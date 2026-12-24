package handler

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"inventory-api/internal/dto"
	"inventory-api/internal/repository"
	"inventory-api/internal/service"
)

type productHandlerRepositoryStub struct{}

func (productHandlerRepositoryStub) List(context.Context, dto.ProductListQuery, *repository.ProductCursor) ([]repository.ProductRecord, error) {
	return nil, nil
}
func (productHandlerRepositoryStub) Get(context.Context, int64) (repository.ProductRecord, error) {
	return repository.ProductRecord{}, nil
}
func (productHandlerRepositoryStub) Create(context.Context, dto.ProductRequest) (repository.ProductRecord, error) {
	return repository.ProductRecord{}, nil
}
func (productHandlerRepositoryStub) Update(context.Context, int64, dto.ProductRequest) (repository.ProductRecord, error) {
	return repository.ProductRecord{}, nil
}
func (productHandlerRepositoryStub) SoftDelete(context.Context, int64) error { return nil }

func TestProductCreateRejectsDirectStockQuantityEdit(t *testing.T) {
	productService := service.NewProductService(productHandlerRepositoryStub{})
	productHandler := NewProductHandler(productService)
	request := httptest.NewRequest(http.MethodPost, "/api/v1/products", strings.NewReader(`{
		"sku":"SKU-1","name":"Item","price":"1.00","stock_quantity":100
	}`))
	response := httptest.NewRecorder()

	productHandler.Create(response, request)

	if response.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, want %d", response.Code, http.StatusBadRequest)
	}
	if !strings.Contains(response.Body.String(), "VALIDATION_ERROR") {
		t.Fatalf("response = %s, want validation error", response.Body.String())
	}
}

func TestProductListRejectsInvalidLimitAndSort(t *testing.T) {
	productHandler := NewProductHandler(service.NewProductService(productHandlerRepositoryStub{}))
	for _, path := range []string{
		"/api/v1/products?limit=101",
		"/api/v1/products?sort=name%27",
		"/api/v1/products?search=ab",
		"/api/v1/products?low_stock=1",
		"/api/v1/products?cursor=" + strings.Repeat("a", 1025),
	} {
		request := httptest.NewRequest(http.MethodGet, path, nil)
		response := httptest.NewRecorder()
		productHandler.List(response, request)
		if response.Code != http.StatusBadRequest {
			t.Errorf("%s status = %d, want %d", path, response.Code, http.StatusBadRequest)
		}
	}
}
