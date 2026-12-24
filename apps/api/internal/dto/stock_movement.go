package dto

import "time"

type StockMovement struct {
	ID        int64     `json:"id"`
	ProductID int64     `json:"product_id"`
	Type      string    `json:"type"`
	Quantity  int64     `json:"quantity"`
	Reason    string    `json:"reason"`
	CreatedBy *int64    `json:"created_by"`
	CreatedAt time.Time `json:"created_at"`
}

type StockMovementRequest struct {
	Type     string `json:"type" validate:"required,oneof=in out adjustment"`
	Quantity int64  `json:"quantity"`
	Reason   string `json:"reason" validate:"required,max=500"`
}

type StockMovementListQuery struct {
	ProductID *int64
	Type      string
	From      *time.Time
	To        *time.Time
	Limit     int
	Cursor    string
}
