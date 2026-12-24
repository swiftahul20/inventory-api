package service

import (
	"context"

	"inventory-api/internal/database"
	"inventory-api/internal/dto"
	"inventory-api/internal/repository"
)

var (
	ErrNotFound = repository.ErrNotFound
	ErrConflict = repository.ErrConflict
)

type CategoryService struct {
	categories repository.CategoryRepository
}

type SupplierService struct {
	suppliers repository.SupplierRepository
}

func NewCategoryService(categories repository.CategoryRepository) *CategoryService {
	return &CategoryService{categories: categories}
}

func NewSupplierService(suppliers repository.SupplierRepository) *SupplierService {
	return &SupplierService{suppliers: suppliers}
}

func (s *CategoryService) List(ctx context.Context) ([]dto.Category, error) {
	values, err := s.categories.List(ctx)
	if err != nil {
		return nil, err
	}
	result := make([]dto.Category, 0, len(values))
	for _, value := range values {
		result = append(result, categoryDTO(value))
	}
	return result, nil
}

func (s *CategoryService) Get(ctx context.Context, id int64) (dto.Category, error) {
	value, err := s.categories.Get(ctx, id)
	if err != nil {
		return dto.Category{}, err
	}
	return categoryDTO(value), nil
}

func (s *CategoryService) Create(ctx context.Context, request dto.CategoryRequest) (dto.Category, error) {
	value, err := s.categories.Create(ctx, request.Name, request.Description)
	if err != nil {
		return dto.Category{}, err
	}
	return categoryDTO(value), nil
}

func (s *CategoryService) Update(ctx context.Context, id int64, request dto.CategoryRequest) (dto.Category, error) {
	value, err := s.categories.Update(ctx, id, request.Name, request.Description)
	if err != nil {
		return dto.Category{}, err
	}
	return categoryDTO(value), nil
}

func (s *CategoryService) Delete(ctx context.Context, id int64) error {
	return s.categories.Delete(ctx, id)
}

func (s *SupplierService) List(ctx context.Context) ([]dto.Supplier, error) {
	values, err := s.suppliers.List(ctx)
	if err != nil {
		return nil, err
	}
	result := make([]dto.Supplier, 0, len(values))
	for _, value := range values {
		result = append(result, supplierDTO(value))
	}
	return result, nil
}

func (s *SupplierService) Get(ctx context.Context, id int64) (dto.Supplier, error) {
	value, err := s.suppliers.Get(ctx, id)
	if err != nil {
		return dto.Supplier{}, err
	}
	return supplierDTO(value), nil
}

func (s *SupplierService) Create(ctx context.Context, request dto.SupplierRequest) (dto.Supplier, error) {
	value, err := s.suppliers.Create(ctx, request.Name, request.ContactName, request.Email, request.Phone)
	if err != nil {
		return dto.Supplier{}, err
	}
	return supplierDTO(value), nil
}

func (s *SupplierService) Update(ctx context.Context, id int64, request dto.SupplierRequest) (dto.Supplier, error) {
	value, err := s.suppliers.Update(ctx, id, request.Name, request.ContactName, request.Email, request.Phone)
	if err != nil {
		return dto.Supplier{}, err
	}
	return supplierDTO(value), nil
}

func (s *SupplierService) Delete(ctx context.Context, id int64) error {
	return s.suppliers.Delete(ctx, id)
}

func categoryDTO(value database.Category) dto.Category {
	return dto.Category{
		ID: value.ID, Name: value.Name, Description: value.Description,
		CreatedAt: value.CreatedAt.Time, UpdatedAt: value.UpdatedAt.Time,
	}
}

func supplierDTO(value database.Supplier) dto.Supplier {
	return dto.Supplier{
		ID: value.ID, Name: value.Name, ContactName: value.ContactName,
		Email: value.Email, Phone: value.Phone,
		CreatedAt: value.CreatedAt.Time, UpdatedAt: value.UpdatedAt.Time,
	}
}
