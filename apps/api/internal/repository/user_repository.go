package repository

import (
	"context"

	"inventory-api/internal/database"
)

type UserRepository interface {
	GetByEmail(ctx context.Context, email string) (database.User, error)
	GetByID(ctx context.Context, id int64) (database.User, error)
	Create(ctx context.Context, name, email, passwordHash, role string) (database.User, error)
}

type userRepository struct {
	queries *database.Queries
}

func NewUserRepository(pool database.DBTX) UserRepository {
	return &userRepository{queries: database.New(pool)}
}

func (r *userRepository) GetByEmail(ctx context.Context, email string) (database.User, error) {
	return r.queries.GetUserByEmail(ctx, email)
}

func (r *userRepository) GetByID(ctx context.Context, id int64) (database.User, error) {
	return r.queries.GetUserByID(ctx, id)
}

func (r *userRepository) Create(ctx context.Context, name, email, passwordHash, role string) (database.User, error) {
	return r.queries.CreateUser(ctx, database.CreateUserParams{
		Name:         name,
		Email:        email,
		PasswordHash: passwordHash,
		Role:         role,
	})
}
