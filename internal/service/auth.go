package service

import (
	"context"
	"errors"

	"inventory-api/internal/dto"
	"inventory-api/internal/repository"

	"golang.org/x/crypto/bcrypt"
)

var ErrInvalidCredentials = errors.New("invalid credentials")

type AuthService struct {
	users repository.UserRepository
}

func NewAuthService(users repository.UserRepository) *AuthService {
	return &AuthService{users: users}
}

func (s *AuthService) Authenticate(ctx context.Context, email, password string) (dto.User, error) {
	user, err := s.users.GetByEmail(ctx, email)
	if err != nil {
		return dto.User{}, ErrInvalidCredentials
	}
	if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(password)); err != nil {
		return dto.User{}, ErrInvalidCredentials
	}
	return dto.User{ID: user.ID, Name: user.Name, Email: user.Email, Role: user.Role}, nil
}

func (s *AuthService) GetByID(ctx context.Context, id int64) (dto.User, error) {
	user, err := s.users.GetByID(ctx, id)
	if err != nil {
		return dto.User{}, err
	}
	return dto.User{ID: user.ID, Name: user.Name, Email: user.Email, Role: user.Role}, nil
}
