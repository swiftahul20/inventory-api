package service

import (
	"encoding/base64"
	"errors"
	"math"
	"testing"
	"time"

	"inventory-api/internal/repository"
)

func TestMovementDelta(t *testing.T) {
	tests := []struct {
		name         string
		movementType string
		quantity     int64
		want         int64
		wantErr      error
	}{
		{name: "incoming", movementType: "in", quantity: 7, want: 7},
		{name: "outgoing stores a negative delta", movementType: "out", quantity: 7, want: -7},
		{name: "signed adjustment", movementType: "adjustment", quantity: -3, want: -3},
		{name: "rejects zero", movementType: "in", quantity: 0, wantErr: ErrInvalidMovement},
		{name: "rejects negative outgoing magnitude", movementType: "out", quantity: -1, wantErr: ErrInvalidMovement},
		{name: "rejects zero adjustment", movementType: "adjustment", quantity: 0, wantErr: ErrInvalidMovement},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			got, err := movementDelta(test.movementType, test.quantity)
			if !errors.Is(err, test.wantErr) {
				t.Fatalf("error = %v, want %v", err, test.wantErr)
			}
			if got != test.want {
				t.Fatalf("delta = %d, want %d", got, test.want)
			}
		})
	}
}

func TestMovementCursorRoundTrip(t *testing.T) {
	createdAt := time.Date(2026, time.December, 14, 3, 0, 0, 123000000, time.UTC)
	encoded, err := encodeMovementCursor(repository.StockMovementRecord{ID: 42, CreatedAt: createdAt})
	if err != nil {
		t.Fatalf("encode cursor: %v", err)
	}
	cursor, err := decodeMovementCursor(encoded)
	if err != nil {
		t.Fatalf("decode cursor: %v", err)
	}
	if cursor.ID != 42 || !cursor.CreatedAt.Equal(createdAt) {
		t.Fatalf("decoded cursor = %#v, want id 42 and timestamp %s", cursor, createdAt)
	}
}

func TestDecodeMovementCursorRejectsMalformedValues(t *testing.T) {
	values := []string{
		"not-base64",
		base64.RawURLEncoding.EncodeToString([]byte(`{"created_at":"2026-12-14T03:00:00Z","id":0}`)),
		base64.RawURLEncoding.EncodeToString([]byte(`{"created_at":"not-a-time","id":1}`)),
	}
	for _, value := range values {
		if _, err := decodeMovementCursor(value); !errors.Is(err, ErrInvalidMovementCursor) {
			t.Errorf("decodeMovementCursor(%q) error = %v, want ErrInvalidMovementCursor", value, err)
		}
	}
}

func TestApplyStockDelta(t *testing.T) {
	tests := []struct {
		name    string
		stock   int64
		delta   int64
		want    int64
		wantErr error
	}{
		{name: "adds", stock: 5, delta: 3, want: 8},
		{name: "allows exact zero", stock: 5, delta: -5, want: 0},
		{name: "rejects below zero", stock: 5, delta: -6, wantErr: ErrInsufficientStock},
		{name: "rejects overflow", stock: math.MaxInt64, delta: 1, wantErr: ErrStockOverflow},
		{name: "rejects an invalid negative balance", stock: -1, delta: 0, wantErr: ErrStockOverflow},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			got, err := applyStockDelta(test.stock, test.delta)
			if !errors.Is(err, test.wantErr) {
				t.Fatalf("error = %v, want %v", err, test.wantErr)
			}
			if got != test.want {
				t.Fatalf("stock = %d, want %d", got, test.want)
			}
		})
	}
}
