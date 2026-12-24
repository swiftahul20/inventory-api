import { createAuthClient } from "better-auth/react"

export const authClient = createAuthClient({
  baseURL:
    (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ||
    (typeof window !== "undefined"
      ? window.location.origin
      : "http://localhost:5173"),
})

export const { signIn, signUp, signOut, useSession, getSession } = authClient
