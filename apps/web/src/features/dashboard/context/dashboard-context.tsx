import * as React from "react"
import {
  ROLE_ACCESS_LABELS,
  type CreateUserDto,
  type GetUsersQueryDto,
  type PaginationMeta,
  type RoleAccessDto,
  type UpdateUserDto,
  type UserDto,
  UserStatus,
  USER_STATUS_LABELS,
} from "@workspace/shared"

import {
  INITIAL_AUDIT_EVENTS,
  type AuditEvent,
  type DashboardUser,
  type UserStatus as DashboardUserStatus,
} from "@/features/dashboard/data/dashboard-data"
import { useRolesQuery } from "@/features/roles/queries"
import {
  useCreateUserMutation,
  useDeleteUserMutation,
  useResetUserPasswordMutation,
  useUpdateUserMutation,
  useUsersQuery,
} from "@/features/users/queries"
import { useSession } from "@/lib/auth-client"

function formatDate(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

function mapUserDtoToDashboardUser(
  user: UserDto,
  roleMap: Map<number, string>
): DashboardUser {
  const roleName =
    roleMap.get(user.role_access) ??
    ROLE_ACCESS_LABELS[user.role_access] ??
    "User"
  const statusLabel = (USER_STATUS_LABELS[user.status] ??
    "Active") as DashboardUserStatus

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: roleName,
    status: statusLabel,
    department: roleName,
    lastActive: formatDate(user.updated_at),
  }
}

interface DashboardContextValue {
  users: DashboardUser[]
  rawUsers: UserDto[]
  roles: RoleAccessDto[]
  meta: PaginationMeta
  isLoading: boolean
  error: string | null
  query: GetUsersQueryDto
  setQuery: React.Dispatch<React.SetStateAction<GetUsersQueryDto>>
  refreshUsers: () => Promise<void>
  refreshRoles: () => Promise<void>
  auditEvents: AuditEvent[]
  addUser: (user: CreateUserDto) => Promise<void>
  updateUser: (id: string, user: UpdateUserDto) => Promise<void>
  resetUserPassword: (id: string) => Promise<void>
  toggleStatus: (id: string) => Promise<void>
  deleteUser: (id: string) => Promise<void>
}

const DashboardContext = React.createContext<DashboardContextValue | null>(null)

const DEFAULT_META: PaginationMeta = {
  total: 0,
  page: 1,
  limit: 10,
  totalPages: 1,
}

export function DashboardProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const [query, setQuery] = React.useState<GetUsersQueryDto>({
    page: 1,
    limit: 10,
  })
  const [auditEvents, setAuditEvents] =
    React.useState<AuditEvent[]>(INITIAL_AUDIT_EVENTS)
  const { data: session } = useSession()
  const isAuthenticated = Boolean(session?.user)

  const usersQuery = useUsersQuery(query, isAuthenticated)
  const rolesQuery = useRolesQuery(isAuthenticated)

  const createUserMutation = useCreateUserMutation()
  const updateUserMutation = useUpdateUserMutation()
  const resetUserPasswordMutation = useResetUserPasswordMutation()
  const deleteUserMutation = useDeleteUserMutation()

  const rawUsers = usersQuery.data?.data ?? []
  const meta = usersQuery.data?.meta ?? DEFAULT_META
  const roles = rolesQuery.data ?? []

  const roleMap = React.useMemo(() => {
    const map = new Map<number, string>()
    for (const r of roles) {
      map.set(r.id, r.name)
    }
    return map
  }, [roles])

  const users = React.useMemo(
    () => rawUsers.map((u) => mapUserDtoToDashboardUser(u, roleMap)),
    [rawUsers, roleMap]
  )

  const appendAudit = React.useCallback(
    (
      action: string,
      target: string,
      severity: AuditEvent["severity"] = "info"
    ) => {
      setAuditEvents((prev) => [
        {
          id: `aud-${Date.now()}`,
          actor: session?.user?.name ?? "Admin",
          action,
          target,
          timestamp: "Just now",
          severity,
        },
        ...prev.slice(0, 9),
      ])
    },
    [session?.user?.name]
  )

  const refreshUsers = React.useCallback(async () => {
    await usersQuery.refetch()
  }, [usersQuery])

  const refreshRoles = React.useCallback(async () => {
    await rolesQuery.refetch()
  }, [rolesQuery])

  const addUser = React.useCallback(
    async (newUser: CreateUserDto) => {
      const created = await createUserMutation.mutateAsync(newUser)
      appendAudit("Added user", created.name, "success")
    },
    [appendAudit, createUserMutation]
  )

  const updateUser = React.useCallback(
    async (id: string, input: UpdateUserDto) => {
      const updated = await updateUserMutation.mutateAsync({
        id,
        payload: input,
      })
      appendAudit("Updated user", updated.name, "info")
    },
    [appendAudit, updateUserMutation]
  )

  const resetUserPassword = React.useCallback(
    async (id: string) => {
      const updated = await resetUserPasswordMutation.mutateAsync(id)
      appendAudit("Reset password to default", updated.name, "warning")
    },
    [appendAudit, resetUserPasswordMutation]
  )

  const toggleStatus = React.useCallback(
    async (id: string) => {
      const targetUser = rawUsers.find((u) => u.id === id)
      if (!targetUser) return

      const nextStatus =
        targetUser.status === UserStatus.SUSPENDED
          ? UserStatus.ACTIVE
          : UserStatus.SUSPENDED

      await updateUserMutation.mutateAsync({
        id,
        payload: { status: nextStatus },
      })
      appendAudit(
        nextStatus === UserStatus.SUSPENDED
          ? "Suspended account"
          : "Reactivated account",
        targetUser.name,
        nextStatus === UserStatus.SUSPENDED ? "warning" : "success"
      )
    },
    [appendAudit, rawUsers, updateUserMutation]
  )

  const deleteUser = React.useCallback(
    async (id: string) => {
      const targetUser = rawUsers.find((u) => u.id === id)
      await deleteUserMutation.mutateAsync(id)
      if (targetUser) {
        appendAudit("Removed user", targetUser.name, "warning")
      }
    },
    [appendAudit, deleteUserMutation, rawUsers]
  )

  const error =
    usersQuery.error instanceof Error ? usersQuery.error.message : null

  const value = React.useMemo(
    () => ({
      users,
      rawUsers,
      roles,
      meta,
      isLoading: usersQuery.isLoading || usersQuery.isFetching,
      error,
      query,
      setQuery,
      refreshUsers,
      refreshRoles,
      auditEvents,
      addUser,
      updateUser,
      resetUserPassword,
      toggleStatus,
      deleteUser,
    }),
    [
      users,
      rawUsers,
      roles,
      meta,
      usersQuery.isLoading,
      usersQuery.isFetching,
      error,
      query,
      refreshUsers,
      refreshRoles,
      auditEvents,
      addUser,
      updateUser,
      resetUserPassword,
      toggleStatus,
      deleteUser,
    ]
  )

  return (
    <DashboardContext.Provider value={value}>
      {children}
    </DashboardContext.Provider>
  )
}

export function useDashboard() {
  const ctx = React.useContext(DashboardContext)
  if (!ctx) {
    throw new Error("useDashboard must be used within a DashboardProvider")
  }
  return ctx
}
