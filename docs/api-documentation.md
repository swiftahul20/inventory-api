# API documentation

Base URL: `http://localhost:8080`

The API prefixes versioned endpoints with `/api/v1`. Send JSON with `Content-Type: application/json`.

## Response format

Successful responses use this envelope:

```json
{
  "data": {}
}
```

Paginated responses add `meta`:

```json
{
  "data": [],
  "meta": {
    "next_cursor": "optional-cursor"
  }
}
```

Errors use this envelope:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": {
      "Email": "email"
    }
  }
}
```

## Authentication

Send the access token from login with protected requests:

```http
Authorization: Bearer <access_token>
```

## Health

### `GET /health`

Checks the database connection.

Response:

```json
{
  "data": {
    "status": "ok"
  }
}
```

Database unavailable response:

```json
{
  "error": {
    "code": "INTERNAL_ERROR",
    "message": "Database unavailable"
  }
}
```

## API version

### `GET /api/v1/`

Response:

```json
{
  "data": {
    "name": "inventory-api",
    "version": "v1"
  }
}
```

## Login

### `POST /api/v1/auth/login`

Request body:

```json
{
  "email": "admin@example.com",
  "password": "change-me-now"
}
```

Validation rules:

- `email` is required and must be a valid email address with a maximum length of 255 characters.
- `password` is required and must contain 8 to 128 characters.

Success response:

```json
{
  "data": {
    "access_token": "<jwt-access-token>",
    "user": {
      "id": 1,
      "name": "Inventory Admin",
      "email": "admin@example.com",
      "role": "admin"
    }
  }
}
```

Invalid credentials response:

```json
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Invalid email or password"
  }
}
```

Rate-limit response:

```json
{
  "error": {
    "code": "TOO_MANY_REQUESTS",
    "message": "Too many login attempts"
  }
}
```

## Current user

### `GET /api/v1/auth/me`

Authentication: required.

Success response:

```json
{
  "data": {
    "id": 1,
    "name": "Inventory Admin",
    "email": "admin@example.com",
    "role": "admin"
  }
}
```

Missing or invalid token response:

```json
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Invalid or expired token"
  }
}
```

## Categories

All category routes require a bearer token. Admin users can create, update, and delete categories. Staff users can read categories.

### `GET /api/v1/categories`

Returns categories sorted by name.

Success response:

```json
{
  "data": [
    {
      "id": 1,
      "name": "Tools",
      "description": "Hand tools and equipment",
      "created_at": "2026-12-14T03:00:00Z",
      "updated_at": "2026-12-14T03:00:00Z"
    }
  ]
}
```

### `GET /api/v1/categories/{id}`

Returns one category. The ID must be a positive integer.

### `POST /api/v1/categories`

Admin only. Request body:

```json
{
  "name": "Tools",
  "description": "Hand tools and equipment"
}
```

`name` is required and limited to 120 characters. `description` is optional and limited to 1000 characters.

Success response: the created category object, inside `data`, with HTTP `201 Created`.

### `PUT /api/v1/categories/{id}`

Admin only. Replaces the category fields. Request body uses the same shape as `POST`.

Success response: the updated category object inside `data`.

### `DELETE /api/v1/categories/{id}`

Admin only.

Success response:

```json
{
  "data": {
    "deleted": true
  }
}
```

Returns `404 NOT_FOUND` when the ID does not exist and `409 CONFLICT` if products reference the category. The product foreign key will enforce this when product records are added.

## Suppliers

All supplier routes require a bearer token. Admin users can create, update, and delete suppliers. Staff users can read suppliers.

### `GET /api/v1/suppliers`

Returns suppliers sorted by name. Each supplier includes `id`, `name`, `contact_name`, `email`, `phone`, `created_at`, and `updated_at`.

### `GET /api/v1/suppliers/{id}`

Returns one supplier. The ID must be a positive integer.

### `POST /api/v1/suppliers`

Admin only. Request body:

```json
{
  "name": "Acme Supply",
  "contact_name": "Sam Lee",
  "email": "sam@example.com",
  "phone": "+1-555-0100"
}
```

`name` is required and limited to 160 characters. The other fields are optional. If supplied, `email` must be a valid email address with a maximum length of 255 characters. `contact_name` is limited to 160 characters and `phone` to 40 characters.

Success response: the created supplier object, inside `data`, with HTTP `201 Created`.

```json
{
  "data": {
    "id": 1,
    "name": "Acme Supply",
    "contact_name": "Sam Lee",
    "email": "sam@example.com",
    "phone": "+1-555-0100",
    "created_at": "2026-12-14T03:00:00Z",
    "updated_at": "2026-12-14T03:00:00Z"
  }
}
```

### `PUT /api/v1/suppliers/{id}`

Admin only. Replaces the supplier fields. Request body uses the same shape as `POST`.

Success response: the updated supplier object inside `data`.

### `DELETE /api/v1/suppliers/{id}`

Admin only.

Success response:

```json
{
  "data": {
    "deleted": true
  }
}
```

Returns `404 NOT_FOUND` when the ID does not exist and `409 CONFLICT` if products reference the supplier. The product foreign key will enforce this when product records are added.

Category and supplier create or update requests return `400 VALIDATION_ERROR` for invalid fields, `401 UNAUTHORIZED` for missing or invalid tokens, `403 FORBIDDEN` when a staff user tries to write, and `409 CONFLICT` when a name is already in use.

## Error codes

| Code | Meaning |
|---|---|
| `VALIDATION_ERROR` | The request body or fields are invalid |
| `NOT_FOUND` | A resource does not exist |
| `CONFLICT` | The request conflicts with existing data |
| `INSUFFICIENT_STOCK` | An outgoing movement exceeds available stock |
| `UNAUTHORIZED` | Authentication is missing or invalid |
| `FORBIDDEN` | The authenticated role cannot perform the action |
| `TOO_MANY_REQUESTS` | The login rate limit was exceeded |
| `INTERNAL_ERROR` | The server could not complete the request |

## Documentation maintenance

Update this file in the same change that adds or modifies an API endpoint:

- Add or update the route, HTTP method, authentication requirement, and role requirement.
- Include a complete request JSON example for endpoints with request bodies.
- Include success and relevant error JSON examples.
- Keep field names, validation rules, status codes, and error codes aligned with the implementation.
- Record a migration or behavior change in the matching phase document when the R&D plan applies.
