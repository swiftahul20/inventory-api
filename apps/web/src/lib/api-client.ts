import type {
  ApiResponse,
  PaginationMeta,
  ValidationErrorItem,
} from "@workspace/shared"

const API_BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? ""

export type FieldErrors = Record<string, string>

function extractFieldErrors(error: unknown): FieldErrors {
  if (!Array.isArray(error)) return {}
  const fieldErrors: FieldErrors = {}
  for (const item of error as ValidationErrorItem[]) {
    if (item && typeof item.path === "string" && typeof item.message === "string") {
      const key = item.path.replace(/^\//, "")
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = item.message
      }
    }
  }
  return fieldErrors
}

export class ApiError extends Error {
  status: number
  fieldErrors: FieldErrors

  constructor(status: number, message: string, fieldErrors: FieldErrors = {}) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<ApiResponse<T, PaginationMeta>> {
  const { headers, ...rest } = options

  const reqHeaders = new Headers(headers)
  if (!reqHeaders.has("Content-Type") && rest.body) {
    reqHeaders.set("Content-Type", "application/json")
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers: reqHeaders,
    credentials: "include",
  })

  let body: ApiResponse<T, PaginationMeta> | { message?: string; error?: unknown } | null = null
  try {
    body = await response.json()
  } catch {
    body = null
  }

  if (!response.ok) {
    const message =
      (body && "message" in body && body.message) ||
      `Request failed with status ${response.status}`
    const fieldErrors =
      body && "error" in body ? extractFieldErrors(body.error) : {}
    throw new ApiError(response.status, message, fieldErrors)
  }

  return body as ApiResponse<T, PaginationMeta>
}
