package dto

import "time"

type DashboardSummary struct {
	TotalProducts       int64                  `json:"total_products"`
	TotalStockUnits     int64                  `json:"total_stock_units"`
	LowStockCount       int64                  `json:"low_stock_count"`
	TotalInventoryValue string                 `json:"total_inventory_value"`
	RecentMovements     []DashboardMovement    `json:"recent_movements"`
	MovementCountsByDay []DashboardDayCount    `json:"movement_counts_by_day"`
	LowStockProducts    []DashboardLowStockRow `json:"low_stock_products"`
}

type DashboardMovement struct {
	ID          int64     `json:"id"`
	ProductID   int64     `json:"product_id"`
	ProductSKU  string    `json:"product_sku"`
	ProductName string    `json:"product_name"`
	Type        string    `json:"type"`
	Quantity    int64     `json:"quantity"`
	Reason      string    `json:"reason"`
	CreatedAt   time.Time `json:"created_at"`
}

type DashboardDayCount struct {
	Date  string `json:"date"`
	Count int64  `json:"count"`
}

type DashboardLowStockRow struct {
	ID            int64  `json:"id"`
	SKU           string `json:"sku"`
	Name          string `json:"name"`
	StockQuantity int64  `json:"stock_quantity"`
	MinStock      int64  `json:"min_stock"`
}
