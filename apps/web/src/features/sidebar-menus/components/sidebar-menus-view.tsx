import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { Menu01Icon, PlusSignIcon } from "@hugeicons/core-free-icons"
import type {
  CreateSidebarMenuDto,
  SidebarMenuDto,
  UpdateSidebarMenuDto,
} from "@workspace/shared"
import { Button } from "@workspace/ui/components/button"

import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog"
import { useRolesQuery } from "@/features/roles/queries"
import { SidebarMenuFormModal } from "@/features/sidebar-menus/components/sidebar-menu-form-modal"
import { SidebarMenusCards } from "@/features/sidebar-menus/components/sidebar-menus-cards"
import {
  useCreateSidebarMenuMutation,
  useDeleteSidebarMenuMutation,
  useReorderSidebarMenusMutation,
  useSidebarMenusQuery,
  useUpdateSidebarMenuMutation,
} from "@/features/sidebar-menus/queries"
import { useSession } from "@/lib/auth-client"

export function SidebarMenusView() {
  const { data: session } = useSession()
  const isAuthenticated = Boolean(session?.user)

  const menusQuery = useSidebarMenusQuery(isAuthenticated)
  const rolesQuery = useRolesQuery(isAuthenticated)
  const createMutation = useCreateSidebarMenuMutation()
  const updateMutation = useUpdateSidebarMenuMutation()
  const reorderMutation = useReorderSidebarMenusMutation()
  const deleteMutation = useDeleteSidebarMenuMutation()

  const [actionError, setActionError] = React.useState<string | null>(null)
  const [isModalOpen, setIsModalOpen] = React.useState(false)
  const [editingMenu, setEditingMenu] = React.useState<SidebarMenuDto | null>(
    null
  )
  const [deletingMenu, setDeletingMenu] =
    React.useState<SidebarMenuDto | null>(null)

  const handleCreate = async (payload: CreateSidebarMenuDto) => {
    await createMutation.mutateAsync(payload)
  }

  const handleUpdate = async (id: number, payload: UpdateSidebarMenuDto) => {
    await updateMutation.mutateAsync({ id, payload })
  }

  const handleReorderGroup = async (reorderedSiblings: SidebarMenuDto[]) => {
    setActionError(null)
    try {
      await reorderMutation.mutateAsync({
        items: reorderedSiblings.map((item, idx) => ({
          id: item.id,
          sort_order: idx + 1,
          parent_id: item.parent_id,
        })),
      })
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to reorder menus"
      )
    }
  }

  const handleConfirmDelete = async () => {
    if (!deletingMenu || deleteMutation.isPending) return
    setActionError(null)
    try {
      await deleteMutation.mutateAsync(deletingMenu.id)
      setDeletingMenu(null)
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to delete sidebar menu"
      )
      setDeletingMenu(null)
    }
  }

  const error =
    actionError ??
    (menusQuery.error instanceof Error ? menusQuery.error.message : null)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3.5">
          <div className="bg-primary/12 text-primary flex size-10 shrink-0 items-center justify-center rounded-2xl dark:text-sky-300">
            <HugeiconsIcon icon={Menu01Icon} className="size-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold tracking-tight sm:text-xl">
              Sidebar Management
            </h2>
            <p className="text-muted-foreground mt-0.5 text-sm">
              Manage sidebar navigation menus, ordering, and role access.
            </p>
          </div>
        </div>

        <Button
          size="lg"
          className="shrink-0 self-start sm:self-center"
          onPress={() => {
            setEditingMenu(null)
            setIsModalOpen(true)
          }}
        >
          <HugeiconsIcon icon={PlusSignIcon} className="size-4" />
          <span>Add Menu</span>
        </Button>
      </div>

      {error ? (
        <div className="bg-destructive/12 text-destructive rounded-2xl px-4 py-3 text-xs font-medium">
          {error}
        </div>
      ) : null}

      <SidebarMenusCards
        menus={menusQuery.data ?? []}
        roles={rolesQuery.data ?? []}
        isLoading={menusQuery.isLoading}
        isReordering={reorderMutation.isPending}
        onEdit={(menu) => {
          setEditingMenu(menu)
          setIsModalOpen(true)
        }}
        onDelete={setDeletingMenu}
        onReorderGroup={handleReorderGroup}
      />

      <SidebarMenuFormModal
        isOpen={isModalOpen}
        editingMenu={editingMenu}
        menus={menusQuery.data ?? []}
        roles={rolesQuery.data ?? []}
        onClose={() => {
          setIsModalOpen(false)
          setEditingMenu(null)
        }}
        onCreate={handleCreate}
        onUpdate={handleUpdate}
      />

      <ConfirmDeleteDialog
        isOpen={Boolean(deletingMenu)}
        title="Delete Sidebar Menu"
        description={
          deletingMenu
            ? `Are you sure you want to delete "${deletingMenu.title}"? Any submenus under it will also be removed.`
            : ""
        }
        isDeleting={deleteMutation.isPending}
        onClose={() => setDeletingMenu(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
