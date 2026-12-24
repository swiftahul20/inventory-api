import { HugeiconsIcon } from "@hugeicons/react"
import {
  Delete02Icon,
  Edit02Icon,
  ResetPasswordIcon,
} from "@hugeicons/core-free-icons"
import {
  type PaginationMeta,
  RoleAccess,
  type UserDto,
  UserStatus as UserStatusCode,
  USER_STATUS_LABELS,
} from "@workspace/shared"
import { cn } from "@workspace/ui/lib/utils"
import { Button } from "@workspace/ui/components/button"

function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
}

function formatDate(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

interface UsersTableProps {
  users: UserDto[]
  meta: PaginationMeta
  roleMap: Map<number, string>
  isLoading: boolean
  busyUserId: string | null
  onEdit: (user: UserDto) => void
  onResetPassword: (user: UserDto) => void
  onToggleStatus: (id: string) => void
  onDelete: (user: UserDto) => void
  onPageChange: (page: number) => void
}

export function UsersTable({
  users,
  meta,
  roleMap,
  isLoading,
  busyUserId,
  onEdit,
  onResetPassword,
  onToggleStatus,
  onDelete,
  onPageChange,
}: UsersTableProps) {
  return (
    <div className="bg-card overflow-hidden rounded-3xl shadow-[0_4px_24px_rgba(0,0,0,0.025)] dark:border dark:border-border dark:shadow-[0_4px_24px_rgba(0,0,0,0.16)]">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-border bg-muted/40 text-muted-foreground border-b text-xs font-medium">
              <th className="px-5 py-3.5">User</th>
              <th className="px-4 py-3.5">Role</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5">Updated</th>
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-border divide-y">
            {isLoading && users.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="text-muted-foreground px-5 py-10 text-center text-sm"
                >
                  Loading users...
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="text-muted-foreground px-5 py-10 text-center text-sm"
                >
                  No users match your current search or filter criteria.
                </td>
              </tr>
            ) : (
              users.map((user) => {
                const isBusy = busyUserId === user.id
                const roleName = roleMap.get(user.role_access) ?? "User"
                const statusLabel = USER_STATUS_LABELS[user.status] ?? "Active"

                return (
                  <tr
                    key={user.id}
                    className="hover:bg-muted/30 transition-colors"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="bg-primary/12 text-primary flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                          {getInitials(user.name)}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-medium">{user.name}</p>
                          <p className="text-muted-foreground truncate text-xs">
                            {user.email}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-lg px-2.5 py-0.5 text-xs font-medium",
                          user.role_access === RoleAccess.SUPER_ADMIN &&
                            "bg-violet-500/15 text-violet-700 dark:text-violet-300",
                          user.role_access === RoleAccess.ADMIN &&
                            "bg-primary/12 text-primary dark:bg-sky-400/15 dark:text-sky-300",
                          user.role_access !== RoleAccess.SUPER_ADMIN &&
                            user.role_access !== RoleAccess.ADMIN &&
                            "bg-muted text-muted-foreground"
                        )}
                      >
                        {roleName}
                      </span>
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium",
                          user.status === UserStatusCode.ACTIVE &&
                            "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
                          user.status === UserStatusCode.INACTIVE &&
                            "bg-amber-500/15 text-amber-700 dark:text-amber-400",
                          user.status === UserStatusCode.SUSPENDED &&
                            "bg-destructive/15 text-destructive"
                        )}
                      >
                        <span
                          className={cn(
                            "size-1.5 rounded-full",
                            user.status === UserStatusCode.ACTIVE &&
                              "bg-emerald-500",
                            user.status === UserStatusCode.INACTIVE &&
                              "bg-amber-500",
                            user.status === UserStatusCode.SUSPENDED &&
                              "bg-destructive"
                          )}
                        />
                        {statusLabel}
                      </span>
                    </td>

                    <td className="text-muted-foreground px-4 py-3.5 text-xs">
                      {formatDate(user.updated_at)}
                    </td>

                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="icon-xs"
                          isDisabled={isBusy}
                          onPress={() => onEdit(user)}
                          aria-label={`Edit ${user.name}`}
                        >
                          <HugeiconsIcon
                            icon={Edit02Icon}
                            className="size-3.5"
                          />
                        </Button>
                        <Button
                          variant="outline"
                          size="icon-xs"
                          isDisabled={isBusy}
                          onPress={() => onResetPassword(user)}
                          aria-label={`Reset password for ${user.name}`}
                        >
                          <HugeiconsIcon
                            icon={ResetPasswordIcon}
                            className="size-3.5"
                          />
                        </Button>
                        <Button
                          variant="outline"
                          size="xs"
                          isDisabled={isBusy}
                          onPress={() => onToggleStatus(user.id)}
                        >
                          {user.status === UserStatusCode.SUSPENDED
                            ? "Activate"
                            : "Suspend"}
                        </Button>
                        <Button
                          variant="destructive"
                          size="icon-xs"
                          isDisabled={isBusy}
                          onPress={() => onDelete(user)}
                          aria-label={`Delete ${user.name}`}
                        >
                          <HugeiconsIcon
                            icon={Delete02Icon}
                            className="size-3.5"
                          />
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="border-border text-muted-foreground flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3 text-xs">
        <span>
          Showing {users.length} of {meta.total} users (Page {meta.page} of{" "}
          {Math.max(1, meta.totalPages)})
        </span>

        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="xs"
            isDisabled={isLoading || meta.page <= 1}
            onPress={() => onPageChange(meta.page - 1)}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="xs"
            isDisabled={isLoading || meta.page >= meta.totalPages}
            onPress={() => onPageChange(meta.page + 1)}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  )
}
