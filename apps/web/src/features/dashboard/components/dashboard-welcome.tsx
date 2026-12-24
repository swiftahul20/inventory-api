import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { DashboardSquare01Icon } from "@hugeicons/core-free-icons"

import { useSession } from "@/lib/auth-client"

function getGreeting(date: Date) {
  const hour = date.getHours()
  if (hour < 12) return "Good morning"
  if (hour < 18) return "Good afternoon"
  return "Good evening"
}

function formatEditorialDate(date: Date) {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  })
}

export function DashboardWelcome() {
  const { data: session } = useSession()
  const userName = session?.user?.name

  const now = React.useMemo(() => new Date(), [])
  const greeting = getGreeting(now)
  const formattedDate = formatEditorialDate(now)

  return (
    <section className="border-border/70 bg-card relative overflow-hidden rounded-3xl border shadow-[0_8px_40px_rgba(0,0,0,0.03)] dark:shadow-[0_8px_40px_rgba(0,0,0,0.22)]">
      {/* Subtle Ambient Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="bg-primary/10 dark:bg-primary/15 absolute -top-24 -right-24 size-80 rounded-full blur-3xl" />
        <div className="bg-chart-2/10 dark:bg-chart-2/12 absolute -bottom-28 left-1/3 size-72 rounded-full blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.035] dark:opacity-[0.05]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
        />
      </div>

      <div className="relative flex flex-col gap-10 p-8 sm:p-12">
        {/* Top Meta Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="border-border/70 bg-background/80 inline-flex items-center gap-2 rounded-full border px-3 py-1 backdrop-blur-xs">
            <span className="relative flex size-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
            </span>
            <span className="text-foreground text-xs font-medium">
              Workspace Ready
            </span>
          </div>

          <p className="text-muted-foreground text-xs font-medium tracking-[0.14em] uppercase">
            {formattedDate}
          </p>
        </div>

        {/* Hero Copy + Editorial Emblem */}
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-4">
            <h1 className="text-foreground text-3xl leading-[1.15] font-semibold tracking-tight sm:text-4xl">
              {userName ? (
                <>
                  {greeting},{" "}
                  <span className="text-primary">{userName}</span>
                </>
              ) : (
                "Welcome to your Workspace"
              )}
            </h1>

            <p className="text-muted-foreground max-w-xl text-sm leading-relaxed sm:text-base">
              Everything is set up and ready to go. Use the sidebar navigation
              to manage your team, configure role-based access, and customize
              your application modules.
            </p>
          </div>

          {/* Geometric Visual Emblem (Desktop) */}
          <div
            aria-hidden="true"
            className="relative hidden shrink-0 lg:flex lg:items-center lg:justify-center"
          >
            <div className="border-border/60 bg-background/60 relative flex size-32 items-center justify-center rounded-3xl border backdrop-blur-sm">
              <div className="border-primary/20 absolute inset-3 rounded-2xl border border-dashed" />
              <div className="bg-primary/12 text-primary flex size-14 items-center justify-center rounded-2xl shadow-xs">
                <HugeiconsIcon
                  icon={DashboardSquare01Icon}
                  className="size-7"
                />
              </div>
            </div>
          </div>
        </div>

      </div>
    </section>
  )
}
