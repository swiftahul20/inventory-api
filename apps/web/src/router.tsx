import type * as React from "react"
import { RoleAccess } from "@workspace/shared"
import {
  Outlet,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router"

import { DashboardLayout } from "@/components/dashboard-layout"
import { NotFoundView } from "@/components/not-found-view"
import { LoginView } from "@/features/auth/components/login-view"
import { DashboardWelcome } from "@/features/dashboard/components/dashboard-welcome"
import {
  DashboardProvider,
  useDashboard,
} from "@/features/dashboard/context/dashboard-context"
import { RoleAccessView } from "@/features/roles/components/role-access-view"
import { SidebarMenusView } from "@/features/sidebar-menus/components/sidebar-menus-view"
import { useMySidebarMenusQuery } from "@/features/sidebar-menus/queries"
import { UsersView } from "@/features/users/components/users-view"
import { AuthProvider, useSession } from "@/lib/auth-client"

function RootComponent() {
  return (
    <AuthProvider>
      <DashboardProvider>
        <Outlet />
      </DashboardProvider>
    </AuthProvider>
  )
}

function DashboardShell() {
  return (
    <DashboardLayout>
      <Outlet />
    </DashboardLayout>
  )
}

function RouteAccessGuard({
  path,
  requiredRoles,
  children,
}: {
  path: string
  requiredRoles?: RoleAccess[]
  children: React.ReactNode
}) {
  const { data: session, isPending: isSessionPending } = useSession()
  const myMenusQuery = useMySidebarMenusQuery(Boolean(session?.user))

  if (isSessionPending || (session?.user && myMenusQuery.isPending)) {
    return null
  }

  const roleAccess = (session?.user as { roleAccess?: RoleAccess } | undefined)
    ?.roleAccess

  if (
    requiredRoles &&
    (!roleAccess || !requiredRoles.includes(roleAccess))
  ) {
    return <NotFoundView />
  }

  if (
    roleAccess === RoleAccess.SUPER_ADMIN &&
    requiredRoles?.includes(RoleAccess.SUPER_ADMIN)
  ) {
    return <>{children}</>
  }

  const hasAccess = (myMenusQuery.data ?? []).some(
    (menu) => menu.path === path && menu.is_active
  )

  if (!hasAccess) {
    return <NotFoundView />
  }

  return <>{children}</>
}

function DashboardRoutePage() {
  return <DashboardWelcome />
}

function UsersRoutePage() {
  return (
    <RouteAccessGuard path="/users">
      <UsersRouteContent />
    </RouteAccessGuard>
  )
}

function UsersRouteContent() {
  const {
    rawUsers,
    roles,
    meta,
    isLoading,
    error,
    setQuery,
    addUser,
    updateUser,
    resetUserPassword,
    toggleStatus,
    deleteUser,
  } = useDashboard()

  return (
    <UsersView
      users={rawUsers}
      roles={roles}
      meta={meta}
      isLoading={isLoading}
      error={error}
      onQueryChange={setQuery}
      onAddUser={addUser}
      onUpdateUser={updateUser}
      onResetPassword={resetUserPassword}
      onToggleStatus={toggleStatus}
      onDeleteUser={deleteUser}
    />
  )
}

const rootRoute = createRootRoute({
  component: RootComponent,
})

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/login",
  component: LoginView,
})

const dashboardLayoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "_dashboard",
  component: DashboardShell,
})

const dashboardRoute = createRoute({
  getParentRoute: () => dashboardLayoutRoute,
  path: "/",
  component: DashboardRoutePage,
})

const usersRoute = createRoute({
  getParentRoute: () => dashboardLayoutRoute,
  path: "/users",
  component: UsersRoutePage,
})

const roleAccessRoute = createRoute({
  getParentRoute: () => dashboardLayoutRoute,
  path: "/users/roles",
  component: () => (
    <RouteAccessGuard path="/users/roles">
      <RoleAccessView />
    </RouteAccessGuard>
  ),
})

const sidebarMenusRoute = createRoute({
  getParentRoute: () => dashboardLayoutRoute,
  path: "/sidebar-menus",
  component: () => (
    <RouteAccessGuard
      path="/sidebar-menus"
      requiredRoles={[RoleAccess.SUPER_ADMIN]}
    >
      <SidebarMenusView />
    </RouteAccessGuard>
  ),
})

const routeTree = rootRoute.addChildren([
  loginRoute,
  dashboardLayoutRoute.addChildren([
    dashboardRoute,
    usersRoute,
    roleAccessRoute,
    sidebarMenusRoute,
  ]),
])

export const router = createRouter({
  routeTree,
  defaultNotFoundComponent: NotFoundView,
})

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}
