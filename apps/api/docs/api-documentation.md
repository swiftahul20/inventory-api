# API documentation

Base URL: `http://localhost:8080`

The API prefixes versioned endpoints with `/api/v1`. Send JSON with `Content-Type: application/json`. Request bodies are limited to 1 MiB.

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
      "email": "email"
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
- Unknown fields and additional JSON values are rejected.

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

Returns `404 NOT_FOUND` when the ID does not exist and `409 CONFLICT` if products reference the category.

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

Returns `404 NOT_FOUND` when the ID does not exist and `409 CONFLICT` if products reference the supplier.

Category and supplier create or update requests return `400 VALIDATION_ERROR` for invalid fields, `401 UNAUTHORIZED` for missing or invalid tokens, `403 FORBIDDEN` when a staff user tries to write, and `409 CONFLICT` when a name is already in use.

## Products

All product routes require a bearer token. Admin users can create, update, and soft-delete products. Staff users can read products. Product create and update requests cannot set `stock_quantity`; new products start at zero. Stock changes will be handled through stock movements.

### `GET /api/v1/products`

Returns active products. It does not calculate a total count.

Query parameters:

| Parameter | Description |
|---|---|
| `search` | Case-insensitive substring search across SKU and name. If nonempty, use 3 to 200 characters. `%` and `_` are treated literally. |
| `category_id` | Filter by positive category ID |
| `supplier_id` | Filter by positive supplier ID |
| `low_stock` | `true` returns products where `stock_quantity <= min_stock` |
| `sort` | `created_at` (default), `name`, `sku`, or `price` |
| `direction` | `asc` or `desc` (default) |
| `limit` | Page size from 1 to 100 (default 50) |
| `cursor` | Opaque cursor from the preceding response |

Example:

```http
GET /api/v1/products?search=adapter&category_id=1&supplier_id=2&low_stock=true&sort=name&direction=asc&limit=25
```

Success response:

```json
{
  "data": [
    {
      "id": 42,
      "sku": "ADP-USB-C-01",
      "name": "USB-C adapter",
      "category_id": 1,
      "supplier_id": 2,
      "price": "12.50",
      "stock_quantity": 0,
      "min_stock": 5,
      "created_at": "2026-12-14T03:00:00Z",
      "updated_at": "2026-12-14T03:00:00Z"
    }
  ],
  "meta": {
    "next_cursor": "eyJzb3J0IjoibmFtZSIsImRpcmVjdGlvbiI6ImFzYyIsInZhbHVlIjoidXNiLWMgYWRhcHRlciIsImlkIjo0Mn0"
  }
}
```

`meta.next_cursor` is omitted when no further page is available. To fetch the next page, send this value as the `cursor` query parameter with the same filters, sort, and direction.

### `GET /api/v1/products/{id}`

Returns one active product. Deleted products return `404 NOT_FOUND`.

### `POST /api/v1/products`

Admin only. Request body:

```json
{
  "sku": "ADP-USB-C-01",
  "name": "USB-C adapter",
  "category_id": 1,
  "supplier_id": 2,
  "price": "12.50",
  "min_stock": 5
}
```

`sku` and `name` are required. SKU is limited to 100 characters and name to 200 characters. `category_id` and `supplier_id` are optional positive integers or `null`. `price` must be a nonnegative decimal with at most 10 integer digits and 2 decimal places. `min_stock` is an optional nonnegative integer. Unknown fields, including `stock_quantity`, are rejected.

Success response: the created product object inside `data`, with HTTP `201 Created`. The returned `stock_quantity` is `0`.

### `PUT /api/v1/products/{id}`

Admin only. Replaces editable product fields. Send the same JSON fields as `POST`. `stock_quantity` remains unchanged.

### `DELETE /api/v1/products/{id}`

Admin only. Sets `deleted_at`; it does not erase the product or its later movement history.

Success response:

```json
{
  "data": {
    "deleted": true
  }
}
```

Active products must have case-insensitively unique SKUs. A deleted product releases its SKU. Duplicate active SKUs and invalid category or supplier references return `409 CONFLICT`. Product list and search requests return `400 VALIDATION_ERROR` for invalid limits, filters, sorts, directions, short searches, or cursors.

## Stock movements

All movement routes require a bearer token. Admin and staff users can create and read movements. A movement updates the ledger and the active product's `stock_quantity` in one transaction. The API does not provide movement update or delete routes.

The ledger stores signed deltas. `in` requests use a positive quantity and store it as positive. `out` requests use a positive quantity and store it as negative. An `adjustment` request uses a signed, nonzero quantity, which is added directly to stock. The resulting stock cannot be negative or exceed the signed 64-bit integer range. The initial stock balances present when the ledger migration runs are recorded as opening-balance adjustments with `created_by: null`.

### `POST /api/v1/products/{id}/movements`

Creates a movement for an active product. The server takes `created_by` from the authenticated user; clients cannot supply it.

Incoming request:

```json
{
  "type": "in",
  "quantity": 25,
  "reason": "Supplier delivery"
}
```

Outgoing request:

```json
{
  "type": "out",
  "quantity": 3,
  "reason": "Customer sale"
}
```

Adjustment request:

```json
{
  "type": "adjustment",
  "quantity": -2,
  "reason": "Damaged units found during count"
}
```

`type` must be `in`, `out`, or `adjustment`. `quantity` must be a positive magnitude for `in` and `out`; adjustment quantity must be nonzero and is a signed delta. `reason` is required and limited to 500 characters.

Success response, HTTP `201 Created`:

```json
{
  "data": {
    "id": 501,
    "product_id": 42,
    "type": "out",
    "quantity": -3,
    "reason": "Customer sale",
    "created_by": 1,
    "created_at": "2026-12-14T03:00:00Z"
  }
}
```

The returned `quantity` is the signed ledger delta. An outgoing movement larger than current stock returns HTTP `409 Conflict`:

```json
{
  "error": {
    "code": "INSUFFICIENT_STOCK",
    "message": "The requested movement exceeds available stock"
  }
}
```

Invalid movement fields return `400 VALIDATION_ERROR`. Missing or soft-deleted products return `404 NOT_FOUND`.

### `GET /api/v1/products/{id}/movements`

Lists movements for one product, newest first. The route accepts the `type`, `from`, `to`, `limit`, and `cursor` query parameters described below. It returns `404 NOT_FOUND` when the product ID does not exist. Soft-deleted products retain their movement history.

### `GET /api/v1/movements`

Lists movements across products, newest first. This route also accepts `product_id` to filter by a product.

| Parameter | Description |
|---|---|
| `product_id` | Filter by positive product ID; global route only |
| `type` | `in`, `out`, or `adjustment` |
| `from` | Inclusive RFC3339 timestamp filter |
| `to` | Inclusive RFC3339 timestamp filter |
| `limit` | Page size from 1 to 100 (default 50) |
| `cursor` | Opaque cursor from the preceding response |

Example:

```http
GET /api/v1/movements?product_id=42&type=out&from=2026-12-01T00:00:00Z&limit=25
```

Success response:

```json
{
  "data": [
    {
      "id": 501,
      "product_id": 42,
      "type": "out",
      "quantity": -3,
      "reason": "Customer sale",
      "created_by": 1,
      "created_at": "2026-12-14T03:00:00Z"
    }
  ],
  "meta": {
    "next_cursor": "eyJjcmVhdGVkX2F0IjoiMjAyNi0xMi0xNFQwMzowMDowMFoiLCJpZCI6NTAxfQ"
  }
}
```

The cursor orders by `created_at DESC, id DESC`; send it with the same filters to fetch the next page. `meta.next_cursor` is omitted when there is no further page.

### Stock reconciliation

Run `make reconcile-stock` from `inventory-api/` to compare each product's `stock_quantity` with the sum of its signed movement quantities. The command exits unsuccessfully and prints up to 100 mismatches if it finds discrepancies.

## Dashboard

### `GET /api/v1/dashboard/summary`

Requires a bearer token. Admin and staff users can access the dashboard summary.

The optional `days` query parameter controls the movement chart range. It accepts `7` (default) or `30`. The chart includes one row per UTC calendar date, including days with no movements. Counts include movements created by authenticated API users, not system-generated opening-balance entries. Each count is a count of movement records, not a sum of moved units.

Example:

```http
GET /api/v1/dashboard/summary?days=7
```

Success response:

```json
{
  "data": {
    "total_products": 1000000,
    "total_stock_units": 249500000,
    "low_stock_count": 50000,
    "total_inventory_value": "1248750000.00",
    "recent_movements": [
      {
        "id": 501,
        "product_id": 42,
        "product_sku": "ADP-USB-C-01",
        "product_name": "USB-C adapter",
        "type": "in",
        "quantity": 25,
        "reason": "Supplier delivery",
        "created_at": "2026-12-15T10:00:00Z"
      }
    ],
    "movement_counts_by_day": [
      {
        "date": "2026-12-09",
        "count": 0
      },
      {
        "date": "2026-12-10",
        "count": 2
      },
      {
        "date": "2026-12-11",
        "count": 0
      },
      {
        "date": "2026-12-12",
        "count": 1
      },
      {
        "date": "2026-12-13",
        "count": 0
      },
      {
        "date": "2026-12-14",
        "count": 3
      },
      {
        "date": "2026-12-15",
        "count": 4
      }
    ],
    "low_stock_products": [
      {
        "id": 42,
        "sku": "ADP-USB-C-01",
        "name": "USB-C adapter",
        "stock_quantity": 2,
        "min_stock": 5
      }
    ]
  }
}
```

`total_products`, `total_stock_units`, and `low_stock_count` include active products only. `total_inventory_value` is the exact decimal string sum of `price * stock_quantity` for active products. The response includes at most 10 recent user-created movements and 10 low-stock products. Low-stock products use the same `stock_quantity <= min_stock` rule as the product list and are ordered by stock quantity, then product ID. The server caches each chart range for up to 15 seconds. Invalid `days` values return HTTP `400`:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "days must be 7 or 30",
    "details": {
      "days": "oneof=7 30"
    }
  }
}
```

## Error codes

| Code | Meaning |
|---|---|
| `VALIDATION_ERROR` | The request body or fields are invalid |
| `NOT_FOUND` | A resource does not exist |
| `CONFLICT` | The request conflicts with existing data |
| `INSUFFICIENT_STOCK` | A movement would reduce available stock below zero |
| `UNAUTHORIZED` | Authentication is missing or invalid |
| `FORBIDDEN` | The authenticated role cannot perform the action |
| `REQUEST_TOO_LARGE` | The request body exceeds 1 MiB |
| `TOO_MANY_REQUESTS` | The login rate limit was exceeded |
| `INTERNAL_ERROR` | The server could not complete the request |

## Documentation maintenance

Update this file in the same change that adds or modifies an API endpoint:

- Add or update the route, HTTP method, authentication requirement, and role requirement.
- Include a complete request JSON example for endpoints with request bodies.
- Include success and relevant error JSON examples.
- Keep field names, validation rules, status codes, and error codes aligned with the implementation.
- Record a migration or behavior change in the matching phase document when the R&D plan applies.
