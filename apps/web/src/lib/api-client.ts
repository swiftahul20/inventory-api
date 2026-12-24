import type {
  ApiResponse,
  PaginationMeta,
  ValidationErrorItem,
} from "@workspace/shared"

import {
  AUTH_INVALID_EVENT,
  clearAccessToken,
  getAccessToken,
} from "@/lib/auth-token"

const API_BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? ""

const INTERNAL_API_BASE_URL = import.meta.env.DEV
  ? ""
  : ((import.meta.env.VITE_INTERNAL_API_URL as string | undefined)?.replace(
      /\/$/,
      ""
    ) ?? "")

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
  const accessToken = path.startsWith("/api/v1/") ? getAccessToken() : null
  if (accessToken && !reqHeaders.has("Authorization")) {
    reqHeaders.set("Authorization", `Bearer ${accessToken}`)
  }

  const requestBaseUrl = path.startsWith("/internal/")
    ? INTERNAL_API_BASE_URL
    : API_BASE_URL
  const response = await fetch(`${requestBaseUrl}${path}`, {
    ...rest,
    headers: reqHeaders,
    credentials: path.startsWith("/api/v1/") ? "omit" : "include",
  })

  const body: ApiResponse<T, PaginationMeta> | { message?: string; error?: unknown } | null =
    await response.json().catch((error: unknown) => {
      if (error instanceof SyntaxError) return null
      throw error
    })

  if (!response.ok) {
    if (response.status === 401 && path.startsWith("/api/v1/")) {
      clearAccessToken()
      window.dispatchEvent(new Event(AUTH_INVALID_EVENT))
    }
    const error =
      body && typeof body === "object" && "error" in body ? body.error : null
    const message =
      (body && "message" in body && body.message) ||
      (error &&
      typeof error === "object" &&
      "message" in error &&
      typeof error.message === "string"
        ? error.message
        : null) ||
      `Request failed with status ${response.status}`
    const fieldErrors =
      body && "error" in body ? extractFieldErrors(body.error) : {}
    throw new ApiError(response.status, message, fieldErrors)
  }

  return body as ApiResponse<T, PaginationMeta>
}
