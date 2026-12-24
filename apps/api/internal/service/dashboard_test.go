package service

import (
	"context"
	"errors"
	"testing"

	"inventory-api/internal/dto"
)

type dashboardRepositoryStub struct {
	days  int32
	calls int
	err   error
}

func (s *dashboardRepositoryStub) GetSummary(_ context.Context, days int32) (dto.DashboardSummary, error) {
	s.days = days
	s.calls++
	return dto.DashboardSummary{
		TotalProducts:       12,
		MovementCountsByDay: []dto.DashboardDayCount{{Date: "2026-12-15", Count: 3}},
	}, s.err
}

func TestDashboardSummaryAcceptsSupportedRanges(t *testing.T) {
	repository := &dashboardRepositoryStub{}
	dashboard := NewDashboardService(repository)
	for _, days := range []int32{7, 30} {
		result, err := dashboard.Summary(context.Background(), days)
		if err != nil {
			t.Fatalf("Summary(%d) returned error: %v", days, err)
		}
		if repository.days != days || result.TotalProducts != 12 {
			t.Fatalf("Summary(%d) result = %#v, repository days = %d", days, result, repository.days)
		}
	}
}

func TestDashboardSummaryCachesAndCopiesResults(t *testing.T) {
	repository := &dashboardRepositoryStub{}
	dashboard := NewDashboardService(repository)
	first, err := dashboard.Summary(context.Background(), 7)
	if err != nil {
		t.Fatalf("first Summary call returned error: %v", err)
	}
	first.MovementCountsByDay[0].Count = 99
	second, err := dashboard.Summary(context.Background(), 7)
	if err != nil {
		t.Fatalf("second Summary call returned error: %v", err)
	}
	if repository.calls != 1 {
		t.Fatalf("repository calls = %d, want 1", repository.calls)
	}
	if second.MovementCountsByDay[0].Count != 3 {
		t.Fatalf("cached chart count = %d, want an unmodified copy with count 3", second.MovementCountsByDay[0].Count)
	}
}

func TestDashboardSummaryRejectsUnsupportedRange(t *testing.T) {
	repository := &dashboardRepositoryStub{}
	dashboard := NewDashboardService(repository)
	if _, err := dashboard.Summary(context.Background(), 14); !errors.Is(err, ErrInvalidDashboardDays) {
		t.Fatalf("Summary(14) error = %v, want ErrInvalidDashboardDays", err)
	}
	if repository.days != 0 {
		t.Fatalf("repository called with %d days after invalid request", repository.days)
	}
}
