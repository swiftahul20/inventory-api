import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { Cancel01Icon, Delete02Icon } from "@hugeicons/core-free-icons"
import { Button } from "@workspace/ui/components/button"

interface ConfirmDeleteDialogProps {
  isOpen: boolean
  title: string
  description: React.ReactNode
  confirmLabel?: string
  isDeleting?: boolean
  onClose: () => void
  onConfirm: () => void
}

export function ConfirmDeleteDialog({
  isOpen,
  title,
  description,
  confirmLabel = "Delete",
  isDeleting = false,
  onClose,
  onConfirm,
}: ConfirmDeleteDialogProps) {
  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
      aria-describedby="confirm-delete-desc"
    >
      <div className="bg-card border-border w-full max-w-sm rounded-2xl border p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="bg-destructive/12 text-destructive flex size-10 shrink-0 items-center justify-center rounded-xl">
              <HugeiconsIcon icon={Delete02Icon} className="size-5" />
            </div>
            <div>
              <h3 id="confirm-delete-title" className="text-base font-semibold">
                {title}
              </h3>
              <p className="text-muted-foreground text-xs">
                This action cannot be undone.
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            isDisabled={isDeleting}
            onPress={onClose}
            aria-label="Close delete confirmation"
          >
            <HugeiconsIcon icon={Cancel01Icon} className="size-4" />
          </Button>
        </div>

        <p
          id="confirm-delete-desc"
          className="text-muted-foreground mt-4 text-sm"
        >
          {description}
        </p>

        <div className="mt-5 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            isDisabled={isDeleting}
            onPress={onClose}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            isDisabled={isDeleting}
            onPress={onConfirm}
          >
            {isDeleting ? "Deleting..." : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
