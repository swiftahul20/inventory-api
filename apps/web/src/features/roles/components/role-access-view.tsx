import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { PlusSignIcon, Shield01Icon } from "@hugeicons/core-free-icons"
import {
  type CreateRoleDto,
  RoleAccess,
  type RoleAccessDto,
  type UpdateRoleDto,
} from "@workspace/shared"
import { Button } from "@workspace/ui/components/button"

import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog"
import { useDashboard } from "@/features/dashboard/context/dashboard-context"
import { RoleFormModal } from "@/features/roles/components/role-form-modal"
import { RolesTable } from "@/features/roles/components/roles-table"
import {
  useCreateRoleMutation,
  useDeleteRoleMutation,
  useRolesQuery,
  useUpdateRoleMutation,
} from "@/features/roles/queries"
import { useSession } from "@/lib/auth-client"

export function RoleAccessView() {
  const { users } = useDashboard()
  const { data: session } = useSession()

  const rolesQuery = useRolesQuery(Boolean(session?.user))
  const createRoleMutation = useCreateRoleMutation()
  const updateRoleMutation = useUpdateRoleMutation()
  const deleteRoleMutation = useDeleteRoleMutation()

  const [actionError, setActionError] = React.useState<string | null>(null)
  const [isModalOpen, setIsModalOpen] = React.useState(false)
  const [editingRole, setEditingRole] = React.useState<RoleAccessDto | null>(
    null
  )
  const [deletingRole, setDeletingRole] = React.useState<RoleAccessDto | null>(
    null
  )

  const handleCreate = async (payload: CreateRoleDto) => {
    await createRoleMutation.mutateAsync(payload)
  }

  const handleUpdate = async (id: number, payload: UpdateRoleDto) => {
    await updateRoleMutation.mutateAsync({ id, payload })
  }

  const handleConfirmDelete = async () => {
    if (
      !deletingRole ||
      deletingRole.id === RoleAccess.SUPER_ADMIN ||
      deleteRoleMutation.isPending
    ) {
      return
    }
    setActionError(null)
    try {
      await deleteRoleMutation.mutateAsync(deletingRole.id)
      setDeletingRole(null)
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to delete role"
      )
      setDeletingRole(null)
    }
  }

  const error =
    actionError ??
    (rolesQuery.error instanceof Error ? rolesQuery.error.message : null)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3.5">
          <div className="bg-primary/12 text-primary flex size-10 shrink-0 items-center justify-center rounded-2xl dark:text-sky-300">
            <HugeiconsIcon icon={Shield01Icon} className="size-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold tracking-tight sm:text-xl">
              Role Access
            </h2>
            <p className="text-muted-foreground mt-0.5 text-sm">
              Manage workspace role definitions and permission levels.
            </p>
          </div>
        </div>

        <Button
          size="lg"
          className="shrink-0 self-start sm:self-center"
          onPress={() => {
            setEditingRole(null)
            setIsModalOpen(true)
          }}
        >
          <HugeiconsIcon icon={PlusSignIcon} className="size-4" />
          <span>Add Role</span>
        </Button>
      </div>

      {error ? (
        <div className="bg-destructive/12 text-destructive rounded-2xl px-4 py-3 text-xs font-medium">
          {error}
        </div>
      ) : null}

      <RolesTable
        roles={rolesQuery.data ?? []}
        users={users}
        isLoading={rolesQuery.isLoading}
        onEdit={(role) => {
          if (role.id === RoleAccess.SUPER_ADMIN) return
          setEditingRole(role)
          setIsModalOpen(true)
        }}
        onDelete={setDeletingRole}
      />

      <RoleFormModal
        isOpen={isModalOpen}
        editingRole={editingRole}
        onClose={() => setIsModalOpen(false)}
        onCreate={handleCreate}
        onUpdate={handleUpdate}
      />

      <ConfirmDeleteDialog
        isOpen={Boolean(deletingRole)}
        title="Delete Role"
        description={
          deletingRole ? (
            <>
              Are you sure you want to delete role{" "}
              <span className="text-foreground font-medium">
                {deletingRole.name}
              </span>
              ?
            </>
          ) : null
        }
        confirmLabel="Delete Role"
        isDeleting={deleteRoleMutation.isPending}
        onClose={() => setDeletingRole(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  )
}
