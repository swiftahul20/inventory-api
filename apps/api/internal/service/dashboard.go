package service

import (
	"context"
	"errors"
	"sync"
	"time"

	"inventory-api/internal/dto"
	"inventory-api/internal/repository"
)

var ErrInvalidDashboardDays = errors.New("dashboard days must be 7 or 30")

const dashboardCacheTTL = 15 * time.Second

type DashboardService struct {
	dashboard repository.DashboardRepository
	mu        sync.Mutex
	cache     map[int32]dashboardCacheEntry
}

type dashboardCacheEntry struct {
	summary   dto.DashboardSummary
	expiresAt time.Time
}

func NewDashboardService(dashboard repository.DashboardRepository) *DashboardService {
	return &DashboardService{
		dashboard: dashboard,
		cache:     make(map[int32]dashboardCacheEntry),
	}
}

func (s *DashboardService) Summary(ctx context.Context, days int32) (dto.DashboardSummary, error) {
	if days != 7 && days != 30 {
		return dto.DashboardSummary{}, ErrInvalidDashboardDays
	}
	s.mu.Lock()
	defer s.mu.Unlock()

	if entry, ok := s.cache[days]; ok && time.Now().Before(entry.expiresAt) {
		return cloneDashboardSummary(entry.summary), nil
	}
	summary, err := s.dashboard.GetSummary(ctx, days)
	if err != nil {
		return dto.DashboardSummary{}, err
	}
	s.cache[days] = dashboardCacheEntry{
		summary:   cloneDashboardSummary(summary),
		expiresAt: time.Now().Add(dashboardCacheTTL),
	}
	return summary, nil
}

func cloneDashboardSummary(summary dto.DashboardSummary) dto.DashboardSummary {
	summary.RecentMovements = append([]dto.DashboardMovement(nil), summary.RecentMovements...)
	summary.MovementCountsByDay = append([]dto.DashboardDayCount(nil), summary.MovementCountsByDay...)
	summary.LowStockProducts = append([]dto.DashboardLowStockRow(nil), summary.LowStockProducts...)
	return summary
}
