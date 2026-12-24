package handler

import (
	"errors"
	"log/slog"
	"net/http"
	"strconv"

	"inventory-api/internal/service"
)

type DashboardHandler struct {
	service *service.DashboardService
}

func NewDashboardHandler(dashboardService *service.DashboardService) *DashboardHandler {
	return &DashboardHandler{service: dashboardService}
}

func (h *DashboardHandler) Summary(w http.ResponseWriter, r *http.Request) {
	days := int64(7)
	if rawDays := r.URL.Query().Get("days"); rawDays != "" {
		parsed, err := strconv.ParseInt(rawDays, 10, 32)
		if err != nil {
			WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "days must be 7 or 30", map[string]any{"days": "oneof=7 30"})
			return
		}
		days = parsed
	}
	summary, err := h.service.Summary(r.Context(), int32(days))
	if err != nil {
		if errors.Is(err, service.ErrInvalidDashboardDays) {
			WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "days must be 7 or 30", map[string]any{"days": "oneof=7 30"})
			return
		}
		slog.Error("dashboard summary request failed", "error", err)
		WriteError(w, http.StatusInternalServerError, "INTERNAL_ERROR", "Could not complete the request", nil)
		return
	}
	WriteJSON(w, http.StatusOK, summary)
}
