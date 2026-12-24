package service

import (
	"context"
	"errors"
	"testing"

	"inventory-api/internal/database"

	"golang.org/x/crypto/bcrypt"
)

type stubUserRepository struct {
	user database.User
	err  error
}

func (r *stubUserRepository) GetByEmail(context.Context, string) (database.User, error) {
	return r.user, r.err
}

func (r *stubUserRepository) GetByID(context.Context, int64) (database.User, error) {
	return r.user, r.err
}

func (r *stubUserRepository) Create(context.Context, string, string, string, string) (database.User, error) {
	return r.user, r.err
}

func TestAuthenticateSuccess(t *testing.T) {
	hash, err := bcrypt.GenerateFromPassword([]byte("valid-password"), bcrypt.MinCost)
	if err != nil {
		t.Fatal(err)
	}
	auth := NewAuthService(&stubUserRepository{user: database.User{
		ID: 1, Name: "Admin", Email: "admin@example.com", PasswordHash: string(hash), Role: "admin",
	}})

	user, err := auth.Authenticate(context.Background(), "admin@example.com", "valid-password")
	if err != nil {
		t.Fatal(err)
	}
	if user.Role != "admin" {
		t.Fatalf("role = %q, want admin", user.Role)
	}
}

func TestAuthenticateRejectsInvalidCredentials(t *testing.T) {
	hash, err := bcrypt.GenerateFromPassword([]byte("valid-password"), bcrypt.MinCost)
	if err != nil {
		t.Fatal(err)
	}
	auth := NewAuthService(&stubUserRepository{user: database.User{
		ID: 1, Name: "Admin", Email: "admin@example.com", PasswordHash: string(hash), Role: "admin",
	}})

	if _, err := auth.Authenticate(context.Background(), "admin@example.com", "wrong-password"); !errors.Is(err, ErrInvalidCredentials) {
		t.Fatalf("error = %v, want ErrInvalidCredentials", err)
	}

	auth = NewAuthService(&stubUserRepository{err: errors.New("not found")})
	if _, err := auth.Authenticate(context.Background(), "missing@example.com", "valid-password"); !errors.Is(err, ErrInvalidCredentials) {
		t.Fatalf("missing user error = %v, want ErrInvalidCredentials", err)
	}
}
