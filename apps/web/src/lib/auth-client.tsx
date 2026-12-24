import * as React from "react"
import { RoleAccess } from "@workspace/shared"

import { apiFetch, ApiError } from "@/lib/api-client"
import {
  AUTH_INVALID_EVENT,
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from "@/lib/auth-token"

interface ApiUser {
  id: number
  name: string
  email: string
  role: string
}

interface LoginResponse {
  access_token: string
  user: ApiUser
}

export interface AuthUser extends ApiUser {
  roleAccess: RoleAccess
}

export interface AuthSession {
  user: AuthUser
}

interface AuthContextValue {
  data: AuthSession | null
  error: string | null
  isPending: boolean
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => void
}

const AuthContext = React.createContext<AuthContextValue | null>(null)

function toAuthUser(user: ApiUser): AuthUser {
  return {
    ...user,
    roleAccess: user.role === "admin" ? RoleAccess.ADMIN : RoleAccess.USER,
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = React.useState<AuthSession | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [isPending, setIsPending] = React.useState(() =>
    Boolean(getAccessToken())
  )

  React.useEffect(() => {
    const handleInvalidToken = () => {
      clearAccessToken()
      setData(null)
    }

    window.addEventListener(AUTH_INVALID_EVENT, handleInvalidToken)
    return () =>
      window.removeEventListener(AUTH_INVALID_EVENT, handleInvalidToken)
  }, [])

  React.useEffect(() => {
    let active = true

    if (!getAccessToken()) {
      return () => {
        active = false
      }
    }

    apiFetch<ApiUser>("/api/v1/auth/me")
      .then(({ data: user }) => {
        if (!user) {
          throw new Error("The API returned no current user.")
        }
        if (active) {
          setData({ user: toAuthUser(user) })
        }
      })
      .catch((err: unknown) => {
        if (active) {
          clearAccessToken()
          setData(null)
          if (!(err instanceof ApiError && err.status === 401)) {
            setError(
              err instanceof ApiError
                ? err.message
                : "Unable to verify your session. Check the API connection and sign in again."
            )
          }
        }
      })
      .finally(() => {
        if (active) {
          setIsPending(false)
        }
      })

    return () => {
      active = false
    }
  }, [])

  const signIn = React.useCallback(async (email: string, password: string) => {
    setError(null)
    const response = await apiFetch<LoginResponse>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    })
    const result = response.data
    if (!result?.access_token || !result.user) {
      throw new ApiError(500, "The API returned an invalid sign-in response.")
    }

    setAccessToken(result.access_token)
    setData({ user: toAuthUser(result.user) })
  }, [])

  const signOut = React.useCallback(() => {
    clearAccessToken()
    setData(null)
    setError(null)
  }, [])

  const value = React.useMemo(
    () => ({ data, error, isPending, signIn, signOut }),
    [data, error, isPending, signIn, signOut]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = React.useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider.")
  }
  return context
}

export function useSession() {
  const { data, error, isPending } = useAuth()
  return { data, error, isPending }
}
