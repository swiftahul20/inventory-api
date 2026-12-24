import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Activity01Icon,
  ArrowUpRight01Icon,
  CheckmarkCircle01Icon,
  Settings01Icon,
  Shield01Icon,
  UserMultipleIcon,
} from "@hugeicons/core-free-icons"
import { cn } from "@workspace/ui/lib/utils"
import { Button } from "@workspace/ui/components/button"

import {
  WEEKLY_TRAFFIC,
  type AuditEvent,
  type DashboardUser,
} from "@/features/dashboard/data/dashboard-data"

interface AdminOverviewProps {
  users: DashboardUser[]
  auditEvents: AuditEvent[]
  onNavigateToUsers: () => void
}

interface SecuritySetting {
  id: string
  label: string
  description: string
  enabled: boolean
}

export function AdminOverview({
  users,
  auditEvents,
  onNavigateToUsers,
}: AdminOverviewProps) {
  const [settings, setSettings] = React.useState<SecuritySetting[]>([
    {
      id: "2fa",
      label: "Enforce 2FA for Admins",
      description: "Require two-factor authentication for all Admin roles.",
      enabled: true,
    },
    {
      id: "invites",
      label: "Restrict Domain Invites",
      description: "Allow invitations only for @company.id email addresses.",
      enabled: true,
    },
    {
      id: "maintenance",
      label: "Read-Only Audit Lock",
      description: "Prevent bulk role changes during scheduled maintenance.",
      enabled: false,
    },
  ])

  const totalUsers = users.length
  const activeUsers = users.filter((u) => u.status === "Active").length
  const adminCount = users.filter(
    (u) => u.role === "Admin" || u.role === "Super Admin"
  ).length
  const pendingInvites = users.filter((u) => u.status === "Inactive").length

  const maxActions = Math.max(...WEEKLY_TRAFFIC.map((d) => d.actions))

  const toggleSetting = (id: string) => {
    setSettings((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, enabled: !item.enabled } : item
      )
    )
  }

  const metrics = [
    {
      label: "Total Users",
      value: totalUsers,
      hint: `${activeUsers} active accounts`,
      icon: UserMultipleIcon,
      accent: "bg-primary/10 text-primary",
    },
    {
      label: "Active Admins",
      value: adminCount,
      hint: "Full workspace access",
      icon: Shield01Icon,
      accent: "bg-chart-2/15 text-chart-3",
    },
    {
      label: "Pending Invites",
      value: pendingInvites,
      hint: "Awaiting confirmation",
      icon: Activity01Icon,
      accent: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
    },
    {
      label: "System Status",
      value: "99.98%",
      hint: "All services operational",
      icon: CheckmarkCircle01Icon,
      accent: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      {/* Intro banner */}
      <div className="bg-card flex flex-col justify-between gap-4 rounded-3xl p-6 shadow-[0_4px_24px_rgba(0,0,0,0.025)] sm:flex-row sm:items-center dark:shadow-[0_4px_24px_rgba(0,0,0,0.16)]">
        <div>
          <h2 className="text-base font-semibold sm:text-lg">
            Admin Control Center
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Monitor workspace health, security policies, and recent admin
            activity.
          </p>
        </div>
        <Button onPress={onNavigateToUsers}>
          <span>Manage Users</span>
          <HugeiconsIcon icon={ArrowUpRight01Icon} className="size-4" />
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <div
            key={metric.label}
            className="bg-card flex flex-col justify-between rounded-3xl p-5 shadow-[0_4px_24px_rgba(0,0,0,0.025)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.16)]"
          >
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground text-sm font-medium">
                {metric.label}
              </span>
              <div
                className={cn(
                  "flex size-9 items-center justify-center rounded-xl",
                  metric.accent
                )}
              >
                <HugeiconsIcon icon={metric.icon} className="size-4" />
              </div>
            </div>
            <div className="mt-4">
              <p className="text-2xl font-semibold tracking-tight tabular-nums">
                {metric.value}
              </p>
              <p className="text-muted-foreground mt-1 text-xs">{metric.hint}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Chart + Security Controls */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Weekly Activity Chart */}
        <div className="bg-card flex flex-col justify-between rounded-3xl p-6 shadow-[0_4px_24px_rgba(0,0,0,0.025)] lg:col-span-2 dark:shadow-[0_4px_24px_rgba(0,0,0,0.16)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold">Weekly Platform Activity</h3>
              <p className="text-muted-foreground text-xs">
                Logins vs. admin actions over the past 7 days
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5">
                <span className="bg-chart-4 inline-block size-2.5 rounded-full" />
                Actions
              </span>
              <span className="flex items-center gap-1.5">
                <span className="bg-chart-1 inline-block size-2.5 rounded-full" />
                Logins
              </span>
            </div>
          </div>

          <div className="mt-6 grid h-52 grid-cols-7 items-end gap-3 pt-4">
            {WEEKLY_TRAFFIC.map((point) => {
              const actionsPct = Math.round((point.actions / maxActions) * 100)
              const loginsPct = Math.round((point.logins / maxActions) * 100)

              return (
                <div
                  key={point.day}
                  className="flex h-full flex-col items-center justify-end gap-2"
                >
                  <div className="flex h-full w-full items-end justify-center gap-1">
                    <div
                      className="bg-chart-1 w-2.5 rounded-t-md transition-all sm:w-3.5"
                      style={{ height: `${loginsPct}%` }}
                      title={`${point.day}: ${point.logins} logins`}
                    />
                    <div
                      className="bg-chart-4 w-2.5 rounded-t-md transition-all sm:w-3.5"
                      style={{ height: `${actionsPct}%` }}
                      title={`${point.day}: ${point.actions} actions`}
                    />
                  </div>
                  <span className="text-muted-foreground text-xs font-medium">
                    {point.day}
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Security & Governance Toggles */}
        <div className="bg-card flex flex-col rounded-3xl p-6 shadow-[0_4px_24px_rgba(0,0,0,0.025)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.16)]">
          <div className="flex items-center gap-2">
            <HugeiconsIcon
              icon={Settings01Icon}
              className="text-muted-foreground size-4"
            />
            <h3 className="text-sm font-semibold">Security Policies</h3>
          </div>
          <p className="text-muted-foreground mt-1 text-xs">
            Quick governance controls for your organization.
          </p>

          <div className="mt-4 flex flex-col gap-3">
            {settings.map((setting) => (
              <div
                key={setting.id}
                className="bg-muted/45 flex items-start justify-between gap-3 rounded-2xl p-3.5"
              >
                <div>
                  <p className="text-sm font-medium leading-snug">
                    {setting.label}
                  </p>
                  <p className="text-muted-foreground mt-0.5 text-xs">
                    {setting.description}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={setting.enabled}
                  onClick={() => toggleSetting(setting.id)}
                  className={cn(
                    "relative mt-0.5 inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors",
                    setting.enabled ? "bg-primary" : "bg-muted"
                  )}
                >
                  <span
                    className={cn(
                      "bg-background inline-block size-3.5 rounded-full shadow-xs transition-transform",
                      setting.enabled ? "translate-x-4.5" : "translate-x-1"
                    )}
                  />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Audit Log */}
      <div className="bg-card rounded-3xl p-6 shadow-[0_4px_24px_rgba(0,0,0,0.025)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.16)]">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold">Recent Audit Log</h3>
            <p className="text-muted-foreground text-xs">
              Latest administrative events across the workspace
            </p>
          </div>
          <span className="bg-muted text-muted-foreground rounded-full px-2.5 py-0.5 text-xs font-medium">
            {auditEvents.length} events
          </span>
        </div>

        <div className="divide-border mt-4 divide-y">
          {auditEvents.map((event) => (
            <div
              key={event.id}
              className="flex flex-col justify-between gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    "size-2 shrink-0 rounded-full",
                    event.severity === "success" && "bg-emerald-500",
                    event.severity === "warning" && "bg-amber-500",
                    event.severity === "info" && "bg-primary"
                  )}
                />
                <p className="text-sm">
                  <span className="font-medium">{event.actor}</span>{" "}
                  <span className="text-muted-foreground">{event.action}</span>{" "}
                  <span className="font-medium">{event.target}</span>
                </p>
              </div>
              <span className="text-muted-foreground pl-5 text-xs sm:pl-0">
                {event.timestamp}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
