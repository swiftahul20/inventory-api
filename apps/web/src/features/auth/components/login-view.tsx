import * as React from "react"
import { useNavigate } from "@tanstack/react-router"
import { HugeiconsIcon } from "@hugeicons/react"
import { Shield01Icon } from "@hugeicons/core-free-icons"
import { Button } from "@workspace/ui/components/button"

import { getSession, signIn } from "@/lib/auth-client"

export function LoginView() {
  const navigate = useNavigate()
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim() || !password.trim() || isSubmitting) return

    setError(null)
    setIsSubmitting(true)
    try {
      const result = await signIn.email({
        email: email.trim(),
        password,
      })

      if (result.error) {
        setError(result.error.message || "Invalid email or password")
        return
      }

      await getSession({ query: { disableCookieCache: true } })
      navigate({ to: "/" })
    } catch {
      setError("Unable to sign in. Please check your connection.")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="bg-background text-foreground flex min-h-svh w-full items-center justify-center bg-gradient-to-b from-primary/8 via-primary/2 to-muted/70 p-4 dark:from-sky-500/15 dark:via-sky-500/4 dark:to-muted/25">
      <div className="bg-card text-card-foreground w-full max-w-sm rounded-3xl p-8 shadow-[0_4px_24px_rgba(0,0,0,0.025)] dark:border dark:border-border dark:shadow-[0_4px_24px_rgba(0,0,0,0.16)]">
        <div className="flex flex-col items-center text-center">
          <div className="bg-primary/12 text-primary flex size-11 items-center justify-center rounded-2xl dark:text-sky-300">
            <HugeiconsIcon icon={Shield01Icon} className="size-5" />
          </div>
          <h1 className="mt-4 text-lg font-semibold tracking-tight">
            Admin Console
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Sign in to access your workspace
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium" htmlFor="login-email">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.id"
              className="border-input bg-background placeholder:text-muted-foreground focus:border-ring h-10 rounded-xl border px-3 text-sm outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium" htmlFor="login-password">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="border-input bg-background placeholder:text-muted-foreground focus:border-ring h-10 rounded-xl border px-3 text-sm outline-none"
            />
          </div>

          {error ? (
            <div className="bg-destructive/12 text-destructive rounded-xl px-3 py-2 text-xs font-medium">
              {error}
            </div>
          ) : null}

          <Button
            type="submit"
            size="lg"
            className="mt-1 w-full tracking-[0.15em] font-bold"
            isDisabled={isSubmitting}
          >
            {isSubmitting ? "Signing In..." : "SIGN IN"}
          </Button>
        </form>
      </div>
    </div>
  )
}
