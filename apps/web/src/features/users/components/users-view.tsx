import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Cancel01Icon,
  ResetPasswordIcon,
  UserAdd01Icon,
  UserMultipleIcon,
} from "@hugeicons/core-free-icons"
import {
  type CreateUserDto,
  type GetUsersQueryDto,
  type PaginationMeta,
  RoleAccess,
  type RoleAccessDto,
  type UpdateUserDto,
  type UserDto,
} from "@workspace/shared"
import { Button } from "@workspace/ui/components/button"
import { toast } from "@workspace/ui/components/sonner"

import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog"
import { UserFormModal } from "@/features/users/components/user-form-modal"
import { UsersFilters } from "@/features/users/components/users-filters"
import { UsersTable } from "@/features/users/components/users-table"

interface UsersViewProps {
  users: UserDto[]
  roles: RoleAccessDto[]
  meta: PaginationMeta
  isLoading: boolean
  error: string | null
  onQueryChange: (updater: (prev: GetUsersQueryDto) => GetUsersQueryDto) => void
  onAddUser: (user: CreateUserDto) => Promise<void>
  onUpdateUser: (id: string, user: UpdateUserDto) => Promise<void>
  onResetPassword: (id: string) => Promise<void>
  onToggleStatus: (id: string) => Promise<void>
  onDeleteUser: (id: string) => Promise<void>
}

const DEFAULT_ROLES: Array<{ id: number; name: string }> = [
  { id: RoleAccess.SUPER_ADMIN, name: "Super Admin" },
  { id: RoleAccess.ADMIN, name: "Admin" },
  { id: RoleAccess.USER, name: "User" },
]

export function UsersView({
  users,
  roles,
  meta,
  isLoading,
  error,
  onQueryChange,
  onAddUser,
  onUpdateUser,
  onResetPassword,
  onToggleStatus,
  onDeleteUser,
}: UsersViewProps) {
  const roleOptions = React.useMemo(
    () => (roles.length > 0 ? roles : DEFAULT_ROLES),
    [roles]
  )

  const roleMap = React.useMemo(() => {
    const map = new Map<number, string>()
    for (const r of roleOptions) {
      map.set(r.id, r.name)
    }
    return map
  }, [roleOptions])

  const [searchInput, setSearchInput] = React.useState("")
  const [roleFilter, setRoleFilter] = React.useState<number | "All">("All")
  const [statusFilter, setStatusFilter] = React.useState<number | "All">("All")

  const [isModalOpen, setIsModalOpen] = React.useState(false)
  const [editingUser, setEditingUser] = React.useState<UserDto | null>(null)
  const [resettingUser, setResettingUser] = React.useState<UserDto | null>(null)
  const [isResetting, setIsResetting] = React.useState(false)
  const [deletingUser, setDeletingUser] = React.useState<UserDto | null>(null)
  const [isDeleting, setIsDeleting] = React.useState(false)
  const [actionError, setActionError] = React.useState<string | null>(null)
  const [busyUserId, setBusyUserId] = React.useState<string | null>(null)

  const handleSearch = () => {
    onQueryChange((prev) => ({
      ...prev,
      page: 1,
      search: searchInput.trim() || undefined,
    }))
  }

  const handleRoleFilter = (value: number | "All") => {
    setRoleFilter(value)
    onQueryChange((prev) => ({
      ...prev,
      page: 1,
      role_access: value === "All" ? undefined : value,
    }))
  }

  const handleStatusFilter = (value: number | "All") => {
    setStatusFilter(value)
    onQueryChange((prev) => ({
      ...prev,
      page: 1,
      status: value === "All" ? undefined : value,
    }))
  }

  const handlePageChange = (nextPage: number) => {
    onQueryChange((prev) => ({ ...prev, page: nextPage }))
  }

  const handleAddUser = async (payload: CreateUserDto) => {
    await onAddUser(payload)
    toast.success(`User ${payload.name} created successfully.`)
  }

  const handleUpdateUser = async (id: string, payload: UpdateUserDto) => {
    await onUpdateUser(id, payload)
    toast.success("User updated successfully.")
  }

  const handleToggle = async (id: string) => {
    setActionError(null)
    setBusyUserId(id)
    try {
      await onToggleStatus(id)
      toast.success("User status updated.")
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to update user status"
      )
    } finally {
      setBusyUserId(null)
    }
  }

  const handleConfirmResetPassword = async () => {
    if (!resettingUser || isResetting) return
    setActionError(null)
    setIsResetting(true)
    setBusyUserId(resettingUser.id)
    try {
      await onResetPassword(resettingUser.id)
      toast.success(
        `Password for ${resettingUser.name} has been reset to the default password.`
      )
      setResettingUser(null)
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to reset user password"
      )
      setResettingUser(null)
    } finally {
      setIsResetting(false)
      setBusyUserId(null)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deletingUser || isDeleting) return
    setActionError(null)
    setIsDeleting(true)
    setBusyUserId(deletingUser.id)
    try {
      await onDeleteUser(deletingUser.id)
      toast.success(`User ${deletingUser.name} deleted successfully.`)
      setDeletingUser(null)
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to delete user"
      )
      setDeletingUser(null)
    } finally {
      setIsDeleting(false)
      setBusyUserId(null)
    }
  }

  const displayError = actionError ?? error

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3.5">
          <div className="bg-primary/12 text-primary flex size-10 shrink-0 items-center justify-center rounded-2xl dark:text-sky-300">
            <HugeiconsIcon icon={UserMultipleIcon} className="size-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold tracking-tight sm:text-xl">
              User Management
            </h2>
            <p className="text-muted-foreground mt-0.5 text-sm">
              Manage team members, assign roles, and control account status.
            </p>
          </div>
        </div>

        <Button
          size="lg"
          className="shrink-0 self-start sm:self-center"
          onPress={() => {
            setEditingUser(null)
            setIsModalOpen(true)
          }}
        >
          <HugeiconsIcon icon={UserAdd01Icon} className="size-4" />
          <span>Add User</span>
        </Button>
      </div>

      {displayError ? (
        <div className="bg-destructive/12 text-destructive rounded-2xl px-4 py-3 text-xs font-medium">
          {displayError}
        </div>
      ) : null}

      <UsersFilters
        searchInput={searchInput}
        onSearchInputChange={setSearchInput}
        onSearchSubmit={handleSearch}
        statusFilter={statusFilter}
        onStatusFilterChange={handleStatusFilter}
        roleFilter={roleFilter}
        onRoleFilterChange={handleRoleFilter}
        roleOptions={roleOptions}
      />

      <UsersTable
        users={users}
        meta={meta}
        roleMap={roleMap}
        isLoading={isLoading}
        busyUserId={busyUserId}
        onEdit={(user) => {
          setEditingUser(user)
          setIsModalOpen(true)
        }}
        onResetPassword={setResettingUser}
        onToggleStatus={(id) => void handleToggle(id)}
        onDelete={setDeletingUser}
        onPageChange={handlePageChange}
      />

      <UserFormModal
        isOpen={isModalOpen}
        editingUser={editingUser}
        roleOptions={roleOptions}
        onClose={() => setIsModalOpen(false)}
        onCreate={handleAddUser}
        onUpdate={handleUpdateUser}
      />

      {resettingUser ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-reset-password-title"
          aria-describedby="confirm-reset-password-desc"
        >
          <div className="bg-card border-border w-full max-w-sm rounded-2xl border p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="bg-primary/12 text-primary flex size-10 shrink-0 items-center justify-center rounded-xl">
                  <HugeiconsIcon icon={ResetPasswordIcon} className="size-5" />
                </div>
                <div>
                  <h3
                    id="confirm-reset-password-title"
                    className="text-base font-semibold"
                  >
                    Reset Password
                  </h3>
                  <p className="text-muted-foreground text-xs">
                    Restore account password to default.
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                isDisabled={isResetting}
                onPress={() => setResettingUser(null)}
                aria-label="Close reset password confirmation"
              >
                <HugeiconsIcon icon={Cancel01Icon} className="size-4" />
              </Button>
            </div>

            <p
              id="confirm-reset-password-desc"
              className="text-muted-foreground mt-4 text-sm"
            >
              Are you sure you want to reset the password for{" "}
              <span className="text-foreground font-medium">
                {resettingUser.name}
              </span>{" "}
              ({resettingUser.email}) to the default password?
            </p>

            <div className="mt-5 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                isDisabled={isResetting}
                onPress={() => setResettingUser(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                isDisabled={isResetting}
                onPress={() => void handleConfirmResetPassword()}
              >
                {isResetting ? "Resetting..." : "Reset Password"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmDeleteDialog
        isOpen={Boolean(deletingUser)}
        title="Delete User"
        description={
          deletingUser ? (
            <>
              Are you sure you want to delete{" "}
              <span className="text-foreground font-medium">
                {deletingUser.name}
              </span>{" "}
              ({deletingUser.email})?
            </>
          ) : null
        }
        confirmLabel="Delete User"
        isDeleting={isDeleting}
        onClose={() => setDeletingUser(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  )
}
