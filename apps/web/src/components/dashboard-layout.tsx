import * as React from "react"
import { Link, useNavigate, useRouterState } from "@tanstack/react-router"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  ArrowRight01Icon,
  Cancel01Icon,
  DashboardSquare01Icon,
  Logout01Icon,
  Menu01Icon,
  Moon02Icon,
  Shield01Icon,
  Sun01Icon,
  UnfoldMoreIcon,
  UserIcon,
} from "@hugeicons/core-free-icons"
import {
  ROLE_ACCESS_LABELS,
  USER_STATUS_LABELS,
  UserStatus,
} from "@workspace/shared"
import { cn } from "@workspace/ui/lib/utils"
import { Button } from "@workspace/ui/components/button"

import { useTheme } from "@/components/theme-provider"
import { resolveSidebarIcon } from "@/features/sidebar-menus/icon-map"
import { useMySidebarMenusQuery } from "@/features/sidebar-menus/queries"
import { getSession, signOut, useSession } from "@/lib/auth-client"
import { queryClient } from "@/lib/query-client"

const STATUS_TEXT_CLASSES: Record<number, string> = {
  [UserStatus.ACTIVE]: "text-emerald-600 dark:text-emerald-400",
  [UserStatus.SUSPENDED]: "text-rose-600 dark:text-rose-400",
  [UserStatus.INACTIVE]: "text-amber-600 dark:text-amber-400",
}

function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
}

export type DashboardRoute = string

interface DashboardLayoutProps {
  children: React.ReactNode
}

interface SubNavItem {
  to: DashboardRoute
  label: string
}

interface NavItem {
  to?: DashboardRoute
  label: string
  icon: typeof DashboardSquare01Icon
  children?: SubNavItem[]
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false)
  const [userMenuOpen, setUserMenuOpen] = React.useState(false)
  const [profileOpen, setProfileOpen] = React.useState(false)
  const [logoutConfirmOpen, setLogoutConfirmOpen] = React.useState(false)
  const [isLoggingOut, setIsLoggingOut] = React.useState(false)
  const userMenuRef = React.useRef<HTMLDivElement>(null)
  const { theme, setTheme } = useTheme()
  const navigate = useNavigate()
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  const [openGroups, setOpenGroups] = React.useState<Record<string, boolean>>(() => ({
    Users: pathname.startsWith("/users"),
  }))
  const { data: session, isPending } = useSession()
  const currentUser = session?.user as
    | {
        name: string
        email: string
        roleAccess?: number
        status?: number
        createdAt?: string | Date
      }
    | undefined
  const myMenusQuery = useMySidebarMenusQuery(Boolean(session?.user))

  React.useEffect(() => {
    if (isPending || session?.user) return

    let cancelled = false
    getSession()
      .then((res) => {
        if (!cancelled && !res.data?.user) {
          navigate({ to: "/login" })
        }
      })
      .catch(() => {
        if (!cancelled) navigate({ to: "/login" })
      })

    return () => {
      cancelled = true
    }
  }, [isPending, session, navigate])

  React.useEffect(() => {
    if (!userMenuOpen) return

    const handleClickOutside = (event: MouseEvent) => {
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(event.target as Node)
      ) {
        setUserMenuOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setUserMenuOpen(false)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    document.addEventListener("keydown", handleKeyDown)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [userMenuOpen])

  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches)

  const navItems: NavItem[] = React.useMemo(() => {
    const dynamicMenus = myMenusQuery.data
    if (!dynamicMenus || dynamicMenus.length === 0) {
      return []
    }

    const byParent = new Map<number | null, typeof dynamicMenus>()
    for (const menu of dynamicMenus) {
      const key = menu.parent_id ?? null
      const list = byParent.get(key) ?? []
      list.push(menu)
      byParent.set(key, list)
    }

    const topLevel = (byParent.get(null) ?? []).sort(
      (a, b) => a.sort_order - b.sort_order || a.id - b.id
    )

    return topLevel.map((parent) => {
      const children = (byParent.get(parent.id) ?? [])
        .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
        .filter((child) => Boolean(child.path))
        .map((child) => ({
          to: child.path!,
          label: child.title,
        }))

      if (children.length > 0) {
        return {
          label: parent.title,
          icon: resolveSidebarIcon(parent.icon),
          children,
        }
      }

      return {
        to: parent.path ?? "/",
        label: parent.title,
        icon: resolveSidebarIcon(parent.icon),
      }
    })
  }, [myMenusQuery.data])

  React.useEffect(() => {
    const activeGroup = navItems.find((item) =>
      item.children?.some((child) => child.to === pathname)
    )
    if (activeGroup) {
      setOpenGroups((prev) =>
        prev[activeGroup.label] ? prev : { ...prev, [activeGroup.label]: true }
      )
    }
  }, [pathname, navItems])

  const currentItem =
    navItems.find(
      (item) =>
        item.to === pathname ||
        item.children?.some((child) => child.to === pathname)
    ) ?? navItems[0]

  const displayName = currentUser?.name ?? "Loading..."
  const displayEmail = currentUser?.email ?? ""
  const displayRole = currentUser
    ? (ROLE_ACCESS_LABELS[currentUser.roleAccess ?? 3] ?? "User")
    : "..."
  const displayStatusCode = currentUser?.status ?? UserStatus.ACTIVE
  const displayStatus = currentUser
    ? (USER_STATUS_LABELS[displayStatusCode] ?? "Active")
    : "..."
  const displayStatusClass =
    STATUS_TEXT_CLASSES[displayStatusCode] ??
    "text-muted-foreground"
  const displayMemberSince = React.useMemo(() => {
    if (!currentUser?.createdAt) return null
    const date = new Date(currentUser.createdAt)
    if (Number.isNaN(date.getTime())) return null
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    })
  }, [currentUser?.createdAt])
  const displayInitials = currentUser ? getInitials(currentUser.name) : ".."

  return (
    <div className="bg-background text-foreground relative flex min-h-svh w-full bg-gradient-to-b from-primary/8 via-primary/2 to-muted/70 dark:from-sky-500/15 dark:via-sky-500/4 dark:to-muted/25">
      {/* Mobile backdrop */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-68 p-3 transition-transform duration-200 lg:sticky lg:top-0 lg:h-svh lg:translate-x-0 lg:pr-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="bg-card lg:bg-card/55 text-card-foreground flex h-full flex-col rounded-3xl shadow-[0_4px_24px_rgba(0,0,0,0.025)] lg:backdrop-blur-xl dark:border dark:border-border dark:shadow-[0_4px_24px_rgba(0,0,0,0.16)]">
          <div className="flex items-center justify-between px-4 pt-4 pb-2">
            <div className="flex items-center gap-2.5">
              <div className="bg-primary/12 text-primary flex size-8 items-center justify-center rounded-lg">
                <HugeiconsIcon icon={Shield01Icon} className="size-4" />
              </div>
              <div className="leading-tight">
                <p className="text-sm font-semibold tracking-tight">
                  Admin Console
                </p>
                <p className="text-muted-foreground text-[11px]">Workspace</p>
              </div>
            </div>

            <Button
              variant="ghost"
              size="icon-sm"
              className="lg:hidden"
              onPress={() => setMobileOpen(false)}
              aria-label="Close navigation"
            >
              <HugeiconsIcon icon={Cancel01Icon} className="size-4" />
            </Button>
          </div>

          <div className="bg-border/60 mx-4 my-2 h-px" />

          <div className="flex-1 overflow-y-auto px-3 py-2">
            <p className="text-muted-foreground mb-2 px-3 text-[11px] font-semibold tracking-wider uppercase">
              Menu
            </p>
            <nav className="flex flex-col gap-1" aria-label="Main navigation">
              {myMenusQuery.isPending ? (
                <div className="flex flex-col gap-2 px-1 py-1">
                  <div className="bg-muted/60 h-9 animate-pulse rounded-xl" />
                  <div className="bg-muted/60 h-9 animate-pulse rounded-xl" />
                  <div className="bg-muted/60 h-9 animate-pulse rounded-xl" />
                </div>
              ) : null}
              {navItems.map((item) => {
                if (item.children) {
                  const groupActive = item.children.some(
                    (child) => child.to === pathname
                  )
                  const groupOpen = Boolean(openGroups[item.label])
                  return (
                    <div key={item.label} className="flex flex-col gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenGroups((prev) => ({
                            ...prev,
                            [item.label]: !prev[item.label],
                          }))
                        }
                        aria-expanded={groupOpen}
                        className={cn(
                          "group relative flex h-10 w-full items-center justify-between rounded-xl px-3 text-left text-sm font-medium transition-all",
                          groupActive
                            ? "bg-primary/12 text-primary font-semibold dark:bg-sky-400/15 dark:text-sky-300"
                            : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"
                        )}
                      >
                        <span
                          className={cn(
                            "bg-primary absolute top-2 bottom-2 left-0 w-1 rounded-r-full transition-opacity dark:bg-sky-400",
                            groupActive ? "opacity-100" : "opacity-0"
                          )}
                        />
                        <span className="flex items-center gap-3">
                          <HugeiconsIcon
                            icon={item.icon}
                            className={cn(
                              "size-4 transition-colors",
                              groupActive
                                ? "text-primary dark:text-sky-300"
                                : "text-muted-foreground group-hover:text-sidebar-foreground"
                            )}
                          />
                          <span>{item.label}</span>
                        </span>
                        <HugeiconsIcon
                          icon={ArrowRight01Icon}
                          className={cn(
                            "size-4 shrink-0 transition-transform duration-200 ease-out",
                            groupOpen && "rotate-90"
                          )}
                        />
                      </button>

                      <div
                        className={cn(
                          "grid transition-[grid-template-rows,opacity] duration-200 ease-out",
                          groupOpen
                            ? "grid-rows-[1fr] opacity-100"
                            : "grid-rows-[0fr] opacity-0"
                        )}
                        aria-hidden={!groupOpen}
                      >
                        <div className="overflow-hidden">
                          <div className="border-border/70 mt-0.5 ml-5 flex flex-col gap-1 border-l pl-3">
                            {item.children.map((child) => {
                              const childActive = pathname === child.to
                              return (
                                <Link
                                  key={child.to}
                                  to={child.to}
                                  tabIndex={groupOpen ? 0 : -1}
                                  onClick={() => setMobileOpen(false)}
                                  className={cn(
                                    "flex h-8.5 items-center rounded-lg px-2.5 text-xs font-medium transition-colors",
                                    childActive
                                      ? "bg-muted text-foreground font-semibold"
                                      : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"
                                  )}
                                >
                                  {child.label}
                                </Link>
                              )
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                }

                const active = pathname === item.to
                return (
                  <Link
                    key={item.to}
                    to={item.to!}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "group relative flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium transition-all",
                      active
                        ? "bg-primary/12 text-primary font-semibold dark:bg-sky-400/15 dark:text-sky-300"
                        : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"
                    )}
                  >
                    <span
                      className={cn(
                        "bg-primary absolute top-2 bottom-2 left-0 w-1 rounded-r-full transition-opacity dark:bg-sky-400",
                        active ? "opacity-100" : "opacity-0"
                      )}
                    />
                    <HugeiconsIcon
                      icon={item.icon}
                      className={cn(
                        "size-4 transition-colors",
                        active
                          ? "text-primary dark:text-sky-300"
                          : "text-muted-foreground group-hover:text-sidebar-foreground"
                      )}
                    />
                    <span>{item.label}</span>
                  </Link>
                )
              })}
            </nav>
          </div>

          <div ref={userMenuRef} className="border-border/60 relative mx-3 border-t py-3">
            {userMenuOpen ? (
              <div
                role="menu"
                aria-label="User menu"
                className="bg-popover text-popover-foreground border-border absolute right-0 bottom-full left-0 z-50 mb-2 overflow-hidden rounded-xl border p-1.5 shadow-lg"
              >
                <div className="border-border mb-1 border-b px-2.5 py-2">
                  <p className="truncate text-xs font-semibold">
                    {displayName}
                  </p>
                  <p className="text-muted-foreground truncate text-[11px]">
                    {displayEmail}
                  </p>
                </div>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setUserMenuOpen(false)
                    setProfileOpen(true)
                  }}
                  className="hover:bg-accent hover:text-accent-foreground flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors"
                >
                  <HugeiconsIcon
                    icon={UserIcon}
                    className="text-muted-foreground size-4"
                  />
                  <span>Profile</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => setTheme(isDark ? "light" : "dark")}
                  className="hover:bg-accent hover:text-accent-foreground flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <HugeiconsIcon
                      icon={isDark ? Sun01Icon : Moon02Icon}
                      className="text-muted-foreground size-4"
                    />
                    <span>{isDark ? "Light Mode" : "Dark Mode"}</span>
                  </span>
                  <span
                    className={cn(
                      "inline-flex h-4 w-7 items-center rounded-full transition-colors",
                      isDark ? "bg-primary" : "bg-muted"
                    )}
                  >
                    <span
                      className={cn(
                        "bg-background inline-block size-3 rounded-full shadow-xs transition-transform",
                        isDark ? "translate-x-3.5" : "translate-x-0.5"
                      )}
                    />
                  </span>
                </button>

                <div className="bg-border my-1 h-px" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setUserMenuOpen(false)
                    setLogoutConfirmOpen(true)
                  }}
                  className="text-destructive hover:bg-destructive/10 flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors"
                >
                  <HugeiconsIcon icon={Logout01Icon} className="size-4" />
                  <span>Logout</span>
                </button>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => setUserMenuOpen((prev) => !prev)}
              aria-expanded={userMenuOpen}
              aria-haspopup="menu"
              className={cn(
                "hover:bg-muted/70 flex w-full cursor-pointer items-center gap-3 rounded-xl p-2 text-left transition-colors",
                userMenuOpen && "bg-muted/80"
              )}
            >
              <div className="relative shrink-0">
                <div className="bg-primary/12 text-primary flex size-8 items-center justify-center rounded-full text-xs font-semibold">
                  {displayInitials}
                </div>
                <span className="border-card absolute right-0 bottom-0 size-2 rounded-full border-2 bg-emerald-500" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium leading-tight">
                  {displayName}
                </p>
                <p className="text-muted-foreground truncate text-[11px]">
                  {displayRole}
                </p>
              </div>
              <HugeiconsIcon
                icon={UnfoldMoreIcon}
                className="text-muted-foreground size-4 shrink-0"
              />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="border-border flex h-14 items-center gap-3 border-b px-4 lg:hidden">
          <Button
            variant="outline"
            size="icon-sm"
            onPress={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <HugeiconsIcon icon={Menu01Icon} className="size-4" />
          </Button>
          <span className="text-sm font-semibold tracking-tight">
            {currentItem?.label ?? "Dashboard"}
          </span>
        </div>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>

      {/* Logout Confirmation Modal */}
      {logoutConfirmOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-logout-title"
          aria-describedby="confirm-logout-desc"
        >
          <div className="bg-card border-border w-full max-w-sm rounded-2xl border p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="bg-destructive/12 text-destructive flex size-10 shrink-0 items-center justify-center rounded-xl">
                  <HugeiconsIcon icon={Logout01Icon} className="size-5" />
                </div>
                <div>
                  <h3
                    id="confirm-logout-title"
                    className="text-base font-semibold"
                  >
                    Confirm Logout
                  </h3>
                  <p className="text-muted-foreground text-xs">
                    End your current session.
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                isDisabled={isLoggingOut}
                onPress={() => setLogoutConfirmOpen(false)}
                aria-label="Close logout confirmation"
              >
                <HugeiconsIcon icon={Cancel01Icon} className="size-4" />
              </Button>
            </div>

            <p
              id="confirm-logout-desc"
              className="text-muted-foreground mt-4 text-sm"
            >
              Are you sure you want to log out from your account?
            </p>

            <div className="mt-5 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                isDisabled={isLoggingOut}
                onPress={() => setLogoutConfirmOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                isDisabled={isLoggingOut}
                onPress={async () => {
                  setIsLoggingOut(true)
                  try {
                    await signOut()
                    queryClient.clear()
                    setLogoutConfirmOpen(false)
                    navigate({ to: "/login" })
                  } finally {
                    setIsLoggingOut(false)
                  }
                }}
              >
                {isLoggingOut ? "Logging out..." : "Logout"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Profile Modal */}
      {profileOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="bg-card border-border w-full max-w-sm rounded-2xl border p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">User Profile</h3>
              <Button
                variant="ghost"
                size="icon-sm"
                onPress={() => setProfileOpen(false)}
                aria-label="Close profile"
              >
                <HugeiconsIcon icon={Cancel01Icon} className="size-4" />
              </Button>
            </div>

            <div className="mt-5 flex items-center gap-3.5">
              <div className="bg-primary/15 text-primary flex size-12 items-center justify-center rounded-full text-sm font-semibold">
                {displayInitials}
              </div>
              <div>
                <p className="font-semibold">{displayName}</p>
                <p className="text-muted-foreground text-xs">
                  {displayEmail}
                </p>
              </div>
            </div>

            <div className="border-border mt-5 space-y-2.5 rounded-xl border p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Role</span>
                <span className="font-medium">{displayRole}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Status</span>
                <span className={cn("font-medium", displayStatusClass)}>
                  {displayStatus}
                </span>
              </div>
              {displayMemberSince ? (
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Member Since</span>
                  <span className="font-medium">{displayMemberSince}</span>
                </div>
              ) : null}
            </div>

            <div className="mt-5 flex justify-end">
              <Button size="sm" onPress={() => setProfileOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
