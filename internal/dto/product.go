package dto

import "time"

type Product struct {
	ID            int64     `json:"id"`
	SKU           string    `json:"sku"`
	Name          string    `json:"name"`
	CategoryID    *int64    `json:"category_id"`
	SupplierID    *int64    `json:"supplier_id"`
	Price         string    `json:"price"`
	StockQuantity int64     `json:"stock_quantity"`
	MinStock      int64     `json:"min_stock"`
	CreatedAt     time.Time `json:"created_at"`
	UpdatedAt     time.Time `json:"updated_at"`
}

type ProductRequest struct {
	SKU        string `json:"sku" validate:"required,min=1,max=100"`
	Name       string `json:"name" validate:"required,min=1,max=200"`
	CategoryID *int64 `json:"category_id" validate:"omitempty,gt=0"`
	SupplierID *int64 `json:"supplier_id" validate:"omitempty,gt=0"`
	Price      string `json:"price" validate:"required"`
	MinStock   int64  `json:"min_stock" validate:"gte=0"`
}

type ProductListQuery struct {
	Search     string
	CategoryID *int64
	SupplierID *int64
	LowStock   bool
	Sort       string
	Direction  string
	Limit      int
	Cursor     string
}
