package service

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"

	"inventory-api/internal/dto"
	"inventory-api/internal/repository"
)

var ErrInvalidCursor = errors.New("invalid product cursor")
var productPricePattern = regexp.MustCompile(`^\d{1,10}(\.\d{1,2})?$`)

type ProductService struct {
	products repository.ProductRepository
}

func NewProductService(products repository.ProductRepository) *ProductService {
	return &ProductService{products: products}
}

func (s *ProductService) List(ctx context.Context, query dto.ProductListQuery) ([]dto.Product, *string, error) {
	var cursor *repository.ProductCursor
	if query.Cursor != "" {
		decoded, err := decodeProductCursor(query.Cursor, query.Sort, query.Direction)
		if err != nil {
			return nil, nil, ErrInvalidCursor
		}
		cursor = &decoded
	}

	values, err := s.products.List(ctx, query, cursor)
	if err != nil {
		return nil, nil, err
	}
	hasMore := len(values) > query.Limit
	if hasMore {
		values = values[:query.Limit]
	}
	result := make([]dto.Product, 0, len(values))
	for _, value := range values {
		result = append(result, productDTO(value))
	}
	var nextCursor *string
	if hasMore && len(values) > 0 {
		encoded, err := encodeProductCursor(values[len(values)-1], query.Sort, query.Direction)
		if err != nil {
			return nil, nil, fmt.Errorf("encode product cursor: %w", err)
		}
		nextCursor = &encoded
	}
	return result, nextCursor, nil
}

func (s *ProductService) Get(ctx context.Context, id int64) (dto.Product, error) {
	value, err := s.products.Get(ctx, id)
	if err != nil {
		return dto.Product{}, err
	}
	return productDTO(value), nil
}

func (s *ProductService) Create(ctx context.Context, request dto.ProductRequest) (dto.Product, error) {
	value, err := s.products.Create(ctx, request)
	if err != nil {
		return dto.Product{}, err
	}
	return productDTO(value), nil
}

func (s *ProductService) Update(ctx context.Context, id int64, request dto.ProductRequest) (dto.Product, error) {
	value, err := s.products.Update(ctx, id, request)
	if err != nil {
		return dto.Product{}, err
	}
	return productDTO(value), nil
}

func (s *ProductService) Delete(ctx context.Context, id int64) error {
	return s.products.SoftDelete(ctx, id)
}

func productDTO(value repository.ProductRecord) dto.Product {
	return dto.Product{
		ID: value.ID, SKU: value.SKU, Name: value.Name,
		CategoryID: value.CategoryID, SupplierID: value.SupplierID,
		Price: value.Price, StockQuantity: value.StockQuantity, MinStock: value.MinStock,
		CreatedAt: value.CreatedAt, UpdatedAt: value.UpdatedAt,
	}
}

func encodeProductCursor(product repository.ProductRecord, sort, direction string) (string, error) {
	value := ""
	switch sort {
	case "created_at":
		value = product.CreatedAt.Format(time.RFC3339Nano)
	case "name":
		value = strings.ToLower(product.Name)
	case "sku":
		value = strings.ToLower(product.SKU)
	case "price":
		value = product.Price
	default:
		return "", ErrInvalidCursor
	}
	payload, err := json.Marshal(repository.ProductCursor{
		Sort: sort, Direction: direction, Value: value, ID: product.ID,
	})
	if err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(payload), nil
}

func decodeProductCursor(encoded, sort, direction string) (repository.ProductCursor, error) {
	payload, err := base64.RawURLEncoding.DecodeString(encoded)
	if err != nil {
		return repository.ProductCursor{}, ErrInvalidCursor
	}
	var cursor repository.ProductCursor
	if err := json.Unmarshal(payload, &cursor); err != nil || cursor.ID < 1 ||
		cursor.Sort != sort || cursor.Direction != direction || cursor.Value == "" {
		return repository.ProductCursor{}, ErrInvalidCursor
	}
	switch sort {
	case "created_at":
		if _, err := time.Parse(time.RFC3339Nano, cursor.Value); err != nil {
			return repository.ProductCursor{}, ErrInvalidCursor
		}
	case "name", "sku":
	case "price":
		if !productPricePattern.MatchString(cursor.Value) {
			return repository.ProductCursor{}, ErrInvalidCursor
		}
	default:
		return repository.ProductCursor{}, ErrInvalidCursor
	}
	return cursor, nil
}
