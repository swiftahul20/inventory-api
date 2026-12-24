import { HugeiconsIcon } from "@hugeicons/react"
import { Delete02Icon, Edit02Icon } from "@hugeicons/core-free-icons"
import { RoleAccess, type RoleAccessDto } from "@workspace/shared"
import { cn } from "@workspace/ui/lib/utils"
import { Button } from "@workspace/ui/components/button"

import type { DashboardUser } from "@/features/dashboard/data/dashboard-data"

interface RolesTableProps {
  roles: RoleAccessDto[]
  users: DashboardUser[]
  isLoading: boolean
  onEdit: (role: RoleAccessDto) => void
  onDelete: (role: RoleAccessDto) => void
}

export function RolesTable({
  roles,
  users,
  isLoading,
  onEdit,
  onDelete,
}: RolesTableProps) {
  return (
    <div className="bg-card overflow-hidden rounded-3xl shadow-[0_4px_24px_rgba(0,0,0,0.025)] dark:border dark:border-border dark:shadow-[0_4px_24px_rgba(0,0,0,0.16)]">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-border bg-muted/40 text-muted-foreground border-b text-xs font-medium">
              <th className="px-5 py-3.5">ID</th>
              <th className="px-4 py-3.5">Role</th>
              <th className="px-4 py-3.5">Description</th>
              <th className="px-4 py-3.5">Members</th>
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-border divide-y">
            {isLoading && roles.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="text-muted-foreground px-5 py-10 text-center text-sm"
                >
                  Loading roles...
                </td>
              </tr>
            ) : roles.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="text-muted-foreground px-5 py-10 text-center text-sm"
                >
                  No role access records found.
                </td>
              </tr>
            ) : (
              roles.map((role) => {
                const isSuperAdmin = role.id === RoleAccess.SUPER_ADMIN
                const memberCount = users.filter(
                  (u) => u.role === role.name
                ).length

                return (
                  <tr
                    key={role.id}
                    className="hover:bg-muted/30 transition-colors"
                  >
                    <td className="text-muted-foreground px-5 py-3.5 font-mono text-xs">
                      #{role.id}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-lg px-2.5 py-0.5 text-xs font-medium",
                          isSuperAdmin &&
                            "bg-violet-500/15 text-violet-700 dark:text-violet-300",
                          role.name === "Admin" &&
                            "bg-primary/12 text-primary dark:bg-sky-400/15 dark:text-sky-300",
                          !isSuperAdmin &&
                            role.name !== "Admin" &&
                            "bg-muted text-muted-foreground"
                        )}
                      >
                        {role.name}
                      </span>
                    </td>
                    <td className="text-muted-foreground px-4 py-3.5 text-xs sm:text-sm">
                      {role.description ?? "-"}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium">
                      {memberCount}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        {isSuperAdmin ? (
                          <span className="bg-muted text-muted-foreground rounded-lg px-2.5 py-1 text-[11px] font-medium">
                            Protected
                          </span>
                        ) : (
                          <>
                            <Button
                              variant="outline"
                              size="icon-xs"
                              onPress={() => onEdit(role)}
                              aria-label={`Edit ${role.name}`}
                            >
                              <HugeiconsIcon
                                icon={Edit02Icon}
                                className="size-3.5"
                              />
                            </Button>
                            <Button
                              variant="destructive"
                              size="icon-xs"
                              onPress={() => onDelete(role)}
                              aria-label={`Delete ${role.name}`}
                            >
                              <HugeiconsIcon
                                icon={Delete02Icon}
                                className="size-3.5"
                              />
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
