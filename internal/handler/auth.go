package handler

import (
	"encoding/json"
	"net/http"
	"time"

	"inventory-api/internal/dto"
	"inventory-api/internal/middleware"
	"inventory-api/internal/service"

	"github.com/go-playground/validator/v10"
)

type AuthHandler struct {
	service       *service.AuthService
	jwtSecret     string
	jwtExpiration time.Duration
	validate      *validator.Validate
}

func NewAuthHandler(authService *service.AuthService, jwtSecret string, jwtExpiration time.Duration) *AuthHandler {
	return &AuthHandler{
		service:       authService,
		jwtSecret:     jwtSecret,
		jwtExpiration: jwtExpiration,
		validate:      validator.New(),
	}
}

func (h *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
	var request dto.LoginRequest
	if err := json.NewDecoder(r.Body).Decode(&request); err != nil {
		WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Invalid JSON body", nil)
		return
	}
	if err := h.validate.Struct(request); err != nil {
		details := make(map[string]any)
		for _, validationError := range err.(validator.ValidationErrors) {
			details[validationError.Field()] = validationError.Tag()
		}
		WriteError(w, http.StatusBadRequest, "VALIDATION_ERROR", "Validation failed", details)
		return
	}

	user, err := h.service.Authenticate(r.Context(), request.Email, request.Password)
	if err != nil {
		WriteError(w, http.StatusUnauthorized, "UNAUTHORIZED", "Invalid email or password", nil)
		return
	}
	token, err := middleware.GenerateToken(h.jwtSecret, h.jwtExpiration, middleware.AuthUser{
		ID: user.ID, Email: user.Email, Role: user.Role,
	})
	if err != nil {
		WriteError(w, http.StatusInternalServerError, "INTERNAL_ERROR", "Could not create access token", nil)
		return
	}
	WriteJSON(w, http.StatusOK, dto.LoginResponse{AccessToken: token, User: user})
}

func (h *AuthHandler) Me(w http.ResponseWriter, r *http.Request) {
	authUser, ok := r.Context().Value(middleware.UserContextKey).(middleware.AuthUser)
	if !ok {
		WriteError(w, http.StatusUnauthorized, "UNAUTHORIZED", "Authentication required", nil)
		return
	}
	user, err := h.service.GetByID(r.Context(), authUser.ID)
	if err != nil {
		WriteError(w, http.StatusUnauthorized, "UNAUTHORIZED", "User not found", nil)
		return
	}
	WriteJSON(w, http.StatusOK, user)
}
