import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { Cancel01Icon } from "@hugeicons/core-free-icons"
import {
  type CreateUserDto,
  RoleAccess,
  type UpdateUserDto,
  type UserDto,
  UserStatus as UserStatusCode,
} from "@workspace/shared"
import { cn } from "@workspace/ui/lib/utils"
import { Button } from "@workspace/ui/components/button"
import { Select } from "@workspace/ui/components/select"

import { ApiError, type FieldErrors } from "@/lib/api-client"

interface UserFormModalProps {
  isOpen: boolean
  editingUser: UserDto | null
  roleOptions: Array<{ id: number; name: string }>
  onClose: () => void
  onCreate: (payload: CreateUserDto) => Promise<void>
  onUpdate: (id: string, payload: UpdateUserDto) => Promise<void>
}

export function UserFormModal({
  isOpen,
  editingUser,
  roleOptions,
  onClose,
  onCreate,
  onUpdate,
}: UserFormModalProps) {
  const [name, setName] = React.useState("")
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [roleAccess, setRoleAccess] = React.useState<number>(RoleAccess.USER)
  const [status, setStatus] = React.useState<number>(UserStatusCode.ACTIVE)
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({})

  React.useEffect(() => {
    if (!isOpen) return
    setFormError(null)
    setFieldErrors({})
    if (editingUser) {
      setName(editingUser.name)
      setEmail(editingUser.email)
      setPassword("")
      setRoleAccess(editingUser.role_access)
      setStatus(editingUser.status)
    } else {
      setName("")
      setEmail("")
      setPassword("")
      setRoleAccess(RoleAccess.USER)
      setStatus(UserStatusCode.ACTIVE)
    }
  }, [isOpen, editingUser])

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
      if (editingUser) {
        await onUpdate(editingUser.id, {
          name: name.trim(),
          email: email.trim(),
          ...(password ? { password } : {}),
          role_access: roleAccess,
          status,
        })
      } else {
        await onCreate({
          name: name.trim(),
          email: email.trim(),
          ...(password ? { password } : {}),
          role_access: roleAccess,
          status,
        })
      }
      onClose()
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length > 0) {
        setFieldErrors(err.fieldErrors)
      } else {
        setFormError(
          err instanceof Error
            ? err.message
            : editingUser
              ? "Failed to update user"
              : "Failed to create user"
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
              {editingUser ? "Edit User" : "Add New User"}
            </h3>
            <p className="text-muted-foreground text-xs">
              {editingUser
                ? "Update member profile, role, and account status."
                : "Create a new workspace member account."}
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
            <label className="text-xs font-medium" htmlFor="user-form-name">
              Full Name
            </label>
            <input
              id="user-form-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                clearFieldError("name")
              }}
              placeholder="e.g. Andi Kusuma"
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
            <label className="text-xs font-medium" htmlFor="user-form-email">
              Email Address
            </label>
            <input
              id="user-form-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                clearFieldError("email")
              }}
              placeholder="andi.kusuma@company.id"
              aria-invalid={Boolean(fieldErrors.email)}
              className={cn(
                "border-input bg-background focus:border-ring h-9 rounded-xl border px-3 text-sm outline-none",
                fieldErrors.email &&
                  "border-destructive focus:border-destructive"
              )}
            />
            {fieldErrors.email ? (
              <p className="text-destructive text-xs">{fieldErrors.email}</p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              className="text-xs font-medium"
              htmlFor="user-form-password"
            >
              {editingUser
                ? "New Password (Optional)"
                : "Password (Optional)"}
            </label>
            <input
              id="user-form-password"
              type="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                clearFieldError("password")
              }}
              placeholder={
                editingUser
                  ? "Leave blank to keep current password"
                  : "Leave blank to use default password"
              }
              aria-invalid={Boolean(fieldErrors.password)}
              className={cn(
                "border-input bg-background focus:border-ring h-9 rounded-xl border px-3 text-sm outline-none",
                fieldErrors.password &&
                  "border-destructive focus:border-destructive"
              )}
            />
            {fieldErrors.password ? (
              <p className="text-destructive text-xs">{fieldErrors.password}</p>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium" htmlFor="user-form-role">
                Role
              </label>
              <Select
                id="user-form-role"
                value={String(roleAccess)}
                onChange={(e) => {
                  setRoleAccess(Number(e.target.value))
                  clearFieldError("role_access")
                }}
                wrapperClassName="w-full"
              >
                {roleOptions.map((option) => (
                  <option key={option.id} value={String(option.id)}>
                    {option.name}
                  </option>
                ))}
              </Select>
              {fieldErrors.role_access ? (
                <p className="text-destructive text-xs">
                  {fieldErrors.role_access}
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                className="text-xs font-medium"
                htmlFor="user-form-status"
              >
                {editingUser ? "Status" : "Initial Status"}
              </label>
              <Select
                id="user-form-status"
                value={String(status)}
                onChange={(e) => {
                  setStatus(Number(e.target.value))
                  clearFieldError("status")
                }}
                wrapperClassName="w-full"
              >
                <option value={String(UserStatusCode.ACTIVE)}>Active</option>
                <option value={String(UserStatusCode.INACTIVE)}>
                  Inactive
                </option>
                {editingUser ? (
                  <option value={String(UserStatusCode.SUSPENDED)}>
                    Suspended
                  </option>
                ) : null}
              </Select>
              {fieldErrors.status ? (
                <p className="text-destructive text-xs">{fieldErrors.status}</p>
              ) : null}
            </div>
          </div>

          <div className="mt-2 flex items-center justify-end gap-2">
            <Button type="button" variant="outline" onPress={onClose}>
              Cancel
            </Button>
            <Button type="submit" isDisabled={isSubmitting}>
              {isSubmitting
                ? editingUser
                  ? "Saving..."
                  : "Creating..."
                : editingUser
                  ? "Save Changes"
                  : "Create User"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
