import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { Cancel01Icon } from "@hugeicons/core-free-icons"
import type { CreateRoleDto, RoleAccessDto, UpdateRoleDto } from "@workspace/shared"
import { cn } from "@workspace/ui/lib/utils"
import { Button } from "@workspace/ui/components/button"

import { ApiError, type FieldErrors } from "@/lib/api-client"

interface RoleFormModalProps {
  isOpen: boolean
  editingRole: RoleAccessDto | null
  onClose: () => void
  onCreate: (payload: CreateRoleDto) => Promise<void>
  onUpdate: (id: number, payload: UpdateRoleDto) => Promise<void>
}

export function RoleFormModal({
  isOpen,
  editingRole,
  onClose,
  onCreate,
  onUpdate,
}: RoleFormModalProps) {
  const [name, setName] = React.useState("")
  const [description, setDescription] = React.useState("")
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({})

  React.useEffect(() => {
    if (!isOpen) return
    setFormError(null)
    setFieldErrors({})
    if (editingRole) {
      setName(editingRole.name)
      setDescription(editingRole.description ?? "")
    } else {
      setName("")
      setDescription("")
    }
  }, [isOpen, editingRole])

  if (!isOpen) return null

  const clearFieldError = (field: string) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSubmitting) return

    setFormError(null)
    setFieldErrors({})
    setIsSubmitting(true)
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
      }
      if (editingRole) {
        await onUpdate(editingRole.id, payload)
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
            : editingRole
              ? "Failed to update role"
              : "Failed to create role"
        )
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="bg-card border-border w-full max-w-md rounded-2xl border p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold">
              {editingRole ? "Edit Role" : "Add New Role"}
            </h3>
            <p className="text-muted-foreground text-xs">
              {editingRole
                ? "Update role name and description."
                : "Create a new workspace role access."}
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

        <form
          noValidate
          onSubmit={handleSubmit}
          className="mt-5 flex flex-col gap-4"
        >
          {formError ? (
            <div className="bg-destructive/12 text-destructive rounded-xl px-3 py-2 text-xs font-medium">
              {formError}
            </div>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium" htmlFor="role-form-name">
              Role Name
            </label>
            <input
              id="role-form-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                clearFieldError("name")
              }}
              placeholder="e.g. Moderator"
              aria-invalid={Boolean(fieldErrors.name)}
              className={cn(
                "border-input bg-background focus:border-ring h-9 rounded-xl border px-3 text-sm outline-none",
                fieldErrors.name && "border-destructive focus:border-destructive"
              )}
            />
            {fieldErrors.name ? (
              <p className="text-destructive text-xs">{fieldErrors.name}</p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              className="text-xs font-medium"
              htmlFor="role-form-description"
            >
              Description
            </label>
            <input
              id="role-form-description"
              type="text"
              value={description}
              onChange={(e) => {
                setDescription(e.target.value)
                clearFieldError("description")
              }}
              placeholder="Role permissions summary"
              aria-invalid={Boolean(fieldErrors.description)}
              className={cn(
                "border-input bg-background focus:border-ring h-9 rounded-xl border px-3 text-sm outline-none",
                fieldErrors.description &&
                  "border-destructive focus:border-destructive"
              )}
            />
            {fieldErrors.description ? (
              <p className="text-destructive text-xs">
                {fieldErrors.description}
              </p>
            ) : null}
          </div>

          <div className="mt-2 flex items-center justify-end gap-2">
            <Button type="button" variant="outline" onPress={onClose}>
              Cancel
            </Button>
            <Button type="submit" isDisabled={isSubmitting}>
              {isSubmitting
                ? editingRole
                  ? "Saving..."
                  : "Creating..."
                : editingRole
                  ? "Save Changes"
                  : "Create Role"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
