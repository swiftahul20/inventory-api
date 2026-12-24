const ACCESS_TOKEN_KEY = "inventory-api-access-token"

export const AUTH_INVALID_EVENT = "inventory-api-auth-invalid"

export function getAccessToken() {
  return typeof window === "undefined"
    ? null
    : window.sessionStorage.getItem(ACCESS_TOKEN_KEY)
}

export function setAccessToken(token: string) {
  window.sessionStorage.setItem(ACCESS_TOKEN_KEY, token)
}

export function clearAccessToken() {
  if (typeof window !== "undefined") {
    window.sessionStorage.removeItem(ACCESS_TOKEN_KEY)
  }
}
