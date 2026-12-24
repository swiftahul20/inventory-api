import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { Cancel01Icon } from "@hugeicons/core-free-icons"
import type {
  CreateSidebarMenuDto,
  RoleAccessDto,
  SidebarMenuDto,
  UpdateSidebarMenuDto,
} from "@workspace/shared"
import { cn } from "@workspace/ui/lib/utils"
import { Button } from "@workspace/ui/components/button"

import {
  SIDEBAR_ICON_OPTIONS,
  resolveSidebarIcon,
} from "@/features/sidebar-menus/icon-map"
import { ApiError, type FieldErrors } from "@/lib/api-client"

interface SidebarMenuFormModalProps {
  isOpen: boolean
  editingMenu: SidebarMenuDto | null
  menus: SidebarMenuDto[]
  roles: RoleAccessDto[]
  onClose: () => void
  onCreate: (payload: CreateSidebarMenuDto) => Promise<void>
  onUpdate: (id: number, payload: UpdateSidebarMenuDto) => Promise<void>
}

export function SidebarMenuFormModal({
  isOpen,
  editingMenu,
  menus,
  roles,
  onClose,
  onCreate,
  onUpdate,
}: SidebarMenuFormModalProps) {
  const [title, setTitle] = React.useState("")
  const [parentId, setParentId] = React.useState<string>("")
  const [path, setPath] = React.useState("")
  const [icon, setIcon] = React.useState<string>("DashboardSquare01Icon")
  const [sortOrder, setSortOrder] = React.useState("0")
  const [isActive, setIsActive] = React.useState(true)
  const [selectedRoleIds, setSelectedRoleIds] = React.useState<number[]>([])
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({})

  React.useEffect(() => {
    if (!isOpen) return
    setFormError(null)
    setFieldErrors({})
    if (editingMenu) {
      setTitle(editingMenu.title)
      setParentId(
        editingMenu.parent_id !== null ? String(editingMenu.parent_id) : ""
      )
      setPath(editingMenu.path ?? "")
      setIcon(editingMenu.icon ?? "")
      setSortOrder(String(editingMenu.sort_order))
      setIsActive(editingMenu.is_active)
      setSelectedRoleIds(editingMenu.role_access_ids)
    } else {
      const topLevelCount = menus.filter((m) => m.parent_id === null).length
      setTitle("")
      setParentId("")
      setPath("")
      setIcon("DashboardSquare01Icon")
      setSortOrder(String(topLevelCount + 1))
      setIsActive(true)
      setSelectedRoleIds(roles.length > 0 ? [roles[0]!.id] : [])
    }
  }, [isOpen, editingMenu, menus, roles])

  if (!isOpen) return null

  const parentOptions = menus.filter(
    (m) => m.parent_id === null && m.id !== editingMenu?.id
  )

  const clearFieldError = (field: string) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const toggleRole = (roleId: number) => {
    setSelectedRoleIds((prev) =>
      prev.includes(roleId)
        ? prev.filter((id) => id !== roleId)
        : [...prev, roleId]
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSubmitting) return

    setFormError(null)
    setFieldErrors({})
    setIsSubmitting(true)

    try {
      const parsedSort = Number(sortOrder)
      const payload = {
        title: title.trim(),
        parent_id: parentId ? Number(parentId) : null,
        path: path.trim() || null,
        icon: parentId ? null : icon || null,
        sort_order: Number.isFinite(parsedSort) ? parsedSort : 0,
        is_active: isActive,
        role_access_ids: selectedRoleIds,
      }

      if (editingMenu) {
        await onUpdate(editingMenu.id, payload)
      } else {
        await onCreate(payload)
      }
      onClose()
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length > 0) {
        setFieldErrors(err.fieldErrors)
      } else {
        setFormError(
          err instanceof Error
            ? err.message
            : editingMenu
              ? "Failed to update sidebar menu"
              : "Failed to create sidebar menu"
        )
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="bg-card border-border max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold">
              {editingMenu ? "Edit Sidebar Menu" : "Add Sidebar Menu"}
            </h3>
            <p className="text-muted-foreground text-xs">
              {editingMenu
                ? "Update menu details, ordering, and role access."
                : "Create a new sidebar menu item and assign role access."}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            onPress={onClose}
            aria-label="Close modal"
          >
            <HugeiconsIcon icon={Cancel01Icon} className="size-4" />
          </Button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="mt-5 space-y-4">
          {formError ? (
            <div className="bg-destructive/12 text-destructive rounded-xl px-3.5 py-2.5 text-xs font-medium">
              {formError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="menu-title"
                className="mb-1.5 block text-xs font-medium"
              >
                Title
              </label>
              <input
                id="menu-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value)
                  clearFieldError("title")
                }}
                placeholder="e.g. Reports"
                className={cn(
                  "border-input bg-background focus:ring-ring/30 h-9 w-full rounded-xl border px-3 text-sm outline-none focus:ring-2",
                  fieldErrors.title &&
                    "border-destructive focus:ring-destructive/30"
                )}
              />
              {fieldErrors.title ? (
                <p className="text-destructive mt-1 text-xs">
                  {fieldErrors.title}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="menu-parent"
                className="mb-1.5 block text-xs font-medium"
              >
                Parent Menu
              </label>
              <select
                id="menu-parent"
                value={parentId}
                onChange={(e) => {
                  setParentId(e.target.value)
                  clearFieldError("parent_id")
                }}
                className="border-input bg-background focus:ring-ring/30 h-9 w-full rounded-xl border px-3 text-sm outline-none focus:ring-2"
              >
                <option value="">None (Top Level)</option>
                {parentOptions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
              {fieldErrors.parent_id ? (
                <p className="text-destructive mt-1 text-xs">
                  {fieldErrors.parent_id}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="menu-sort"
                className="mb-1.5 block text-xs font-medium"
              >
                Sort Order
              </label>
              <input
                id="menu-sort"
                type="number"
                min={0}
                value={sortOrder}
                onChange={(e) => {
                  setSortOrder(e.target.value)
                  clearFieldError("sort_order")
                }}
                className={cn(
                  "border-input bg-background focus:ring-ring/30 h-9 w-full rounded-xl border px-3 text-sm outline-none focus:ring-2",
                  fieldErrors.sort_order &&
                    "border-destructive focus:ring-destructive/30"
                )}
              />
              {fieldErrors.sort_order ? (
                <p className="text-destructive mt-1 text-xs">
                  {fieldErrors.sort_order}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="menu-path"
                className="mb-1.5 block text-xs font-medium"
              >
                Path <span className="text-muted-foreground">(optional)</span>
              </label>
              <input
                id="menu-path"
                type="text"
                value={path}
                onChange={(e) => {
                  setPath(e.target.value)
                  clearFieldError("path")
                }}
                placeholder="e.g. /reports"
                className={cn(
                  "border-input bg-background focus:ring-ring/30 h-9 w-full rounded-xl border px-3 text-sm outline-none focus:ring-2",
                  fieldErrors.path &&
                    "border-destructive focus:ring-destructive/30"
                )}
              />
              {fieldErrors.path ? (
                <p className="text-destructive mt-1 text-xs">
                  {fieldErrors.path}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="menu-icon"
                className="mb-1.5 block text-xs font-medium"
              >
                Icon
              </label>
              <div className="flex items-center gap-2">
                <div className="bg-muted flex size-9 shrink-0 items-center justify-center rounded-xl">
                  <HugeiconsIcon
                    icon={resolveSidebarIcon(icon)}
                    className="size-4"
                  />
                </div>
                <select
                  id="menu-icon"
                  value={icon}
                  disabled={Boolean(parentId)}
                  onChange={(e) => {
                    setIcon(e.target.value)
                    clearFieldError("icon")
                  }}
                  className="border-input bg-background focus:ring-ring/30 h-9 w-full rounded-xl border px-3 text-sm outline-none focus:ring-2 disabled:opacity-50"
                >
                  {SIDEBAR_ICON_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border px-3.5 py-2.5">
            <div>
              <p className="text-xs font-medium">Active Status</p>
              <p className="text-muted-foreground text-[11px]">
                Show this menu item in the sidebar
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isActive}
              onClick={() => setIsActive((prev) => !prev)}
              className={cn(
                "relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors",
                isActive ? "bg-primary" : "bg-muted"
              )}
            >
              <span
                className={cn(
                  "bg-background inline-block size-3.5 rounded-full shadow-xs transition-transform",
                  isActive ? "translate-x-4.5" : "translate-x-1"
                )}
              />
            </button>
          </div>

          <div>
            <p className="mb-2 block text-xs font-medium">Role Access</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {roles.map((role) => {
                const checked = selectedRoleIds.includes(role.id)
                return (
                  <label
                    key={role.id}
                    className={cn(
                      "flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs transition-colors",
                      checked
                        ? "border-primary/40 bg-primary/8 font-medium"
                        : "border-border hover:bg-muted/40"
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleRole(role.id)}
                      className="accent-primary size-3.5 rounded"
                    />
                    <span>{role.name}</span>
                  </label>
                )
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onPress={onClose}>
              Cancel
            </Button>
            <Button type="submit" isDisabled={isSubmitting}>
              {isSubmitting
                ? "Saving..."
                : editingMenu
                  ? "Save Changes"
                  : "Create Menu"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
