import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { Delete02Icon, PencilEdit01Icon } from "@hugeicons/core-free-icons"
import type { RoleAccessDto, SidebarMenuDto } from "@workspace/shared"
import { cn } from "@workspace/ui/lib/utils"
import { Button } from "@workspace/ui/components/button"

import { resolveSidebarIcon } from "@/features/sidebar-menus/icon-map"

interface SidebarMenusCardsProps {
  menus: SidebarMenuDto[]
  roles: RoleAccessDto[]
  isLoading: boolean
  isReordering: boolean
  onEdit: (menu: SidebarMenuDto) => void
  onDelete: (menu: SidebarMenuDto) => void
  onReorderGroup: (reorderedSiblings: SidebarMenuDto[]) => void
}

function DragHandle() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="currentColor"
      className="text-muted-foreground size-4 shrink-0 cursor-grab active:cursor-grabbing"
      aria-hidden="true"
    >
      <circle cx="5.5" cy="3.5" r="1.2" />
      <circle cx="10.5" cy="3.5" r="1.2" />
      <circle cx="5.5" cy="8" r="1.2" />
      <circle cx="10.5" cy="8" r="1.2" />
      <circle cx="5.5" cy="12.5" r="1.2" />
      <circle cx="10.5" cy="12.5" r="1.2" />
    </svg>
  )
}

export function SidebarMenusCards({
  menus,
  roles,
  isLoading,
  isReordering,
  onEdit,
  onDelete,
  onReorderGroup,
}: SidebarMenusCardsProps) {
  const [draggedItem, setDraggedItem] = React.useState<{
    id: number
    parentId: number | null
  } | null>(null)
  const [dragOverId, setDragOverId] = React.useState<number | null>(null)

  const roleMap = new Map(roles.map((r) => [r.id, r.name]))

  const byParent = React.useMemo(() => {
    const map = new Map<number | null, SidebarMenuDto[]>()
    for (const menu of menus) {
      const key = menu.parent_id ?? null
      const list = map.get(key) ?? []
      list.push(menu)
      map.set(key, list)
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
    }
    return map
  }, [menus])

  const topLevelMenus = byParent.get(null) ?? []

  const handleDragStart = (
    e: React.DragEvent,
    menu: SidebarMenuDto
  ) => {
    e.stopPropagation()
    setDraggedItem({ id: menu.id, parentId: menu.parent_id ?? null })
    e.dataTransfer.effectAllowed = "move"
    e.dataTransfer.setData("text/plain", String(menu.id))
  }

  const handleDragOver = (
    e: React.DragEvent,
    target: SidebarMenuDto
  ) => {
    if (!draggedItem) return
    if (draggedItem.parentId !== (target.parent_id ?? null)) return
    e.preventDefault()
    e.stopPropagation()
    e.dataTransfer.dropEffect = "move"
    if (dragOverId !== target.id) {
      setDragOverId(target.id)
    }
  }

  const handleDrop = (
    e: React.DragEvent,
    target: SidebarMenuDto
  ) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOverId(null)

    if (!draggedItem) return
    const targetParentId = target.parent_id ?? null
    if (draggedItem.parentId !== targetParentId || draggedItem.id === target.id) {
      setDraggedItem(null)
      return
    }

    const siblings = [...(byParent.get(targetParentId) ?? [])]
    const fromIndex = siblings.findIndex((m) => m.id === draggedItem.id)
    const toIndex = siblings.findIndex((m) => m.id === target.id)

    if (fromIndex >= 0 && toIndex >= 0) {
      const [moved] = siblings.splice(fromIndex, 1)
      siblings.splice(toIndex, 0, moved!)
      onReorderGroup(siblings)
    }

    setDraggedItem(null)
  }

  const handleDragEnd = () => {
    setDraggedItem(null)
    setDragOverId(null)
  }

  if (isLoading) {
    return (
      <div className="flex flex-col gap-3">
        {[1, 2, 3].map((n) => (
          <div
            key={n}
            className="bg-card h-24 animate-pulse rounded-3xl p-5 shadow-[0_4px_24px_rgba(0,0,0,0.025)] dark:border dark:border-border dark:shadow-[0_4px_24px_rgba(0,0,0,0.16)]"
          />
        ))}
      </div>
    )
  }

  if (topLevelMenus.length === 0) {
    return (
      <div className="bg-card text-muted-foreground rounded-3xl p-10 text-center text-sm shadow-[0_4px_24px_rgba(0,0,0,0.025)] dark:border dark:border-border dark:shadow-[0_4px_24px_rgba(0,0,0,0.16)]">
        No sidebar menus configured yet.
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {topLevelMenus.map((menu) => {
        const children = byParent.get(menu.id) ?? []
        const isDragging = draggedItem?.id === menu.id
        const isDragOver =
          dragOverId === menu.id && draggedItem?.parentId === null

        return (
          <div
            key={menu.id}
            draggable={!isReordering}
            onDragStart={(e) => handleDragStart(e, menu)}
            onDragOver={(e) => handleDragOver(e, menu)}
            onDrop={(e) => handleDrop(e, menu)}
            onDragEnd={handleDragEnd}
            className={cn(
              "bg-card rounded-3xl p-5 shadow-[0_4px_24px_rgba(0,0,0,0.025)] transition-all dark:border dark:border-border dark:shadow-[0_4px_24px_rgba(0,0,0,0.16)]",
              isDragging && "opacity-50",
              isDragOver && "ring-primary/50 ring-2"
            )}
          >
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3.5">
                <DragHandle />

                <div className="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-xl dark:text-sky-300">
                  <HugeiconsIcon
                    icon={resolveSidebarIcon(menu.icon)}
                    className="size-5"
                  />
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold tracking-tight sm:text-base">
                      {menu.title}
                    </h3>
                    {menu.path ? (
                      <code className="bg-muted rounded-md px-2 py-0.5 text-xs">
                        {menu.path}
                      </code>
                    ) : (
                      <span className="bg-muted/70 text-muted-foreground rounded-md px-2 py-0.5 text-xs">
                        Group
                      </span>
                    )}
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                        menu.is_active
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      {menu.is_active ? "Active" : "Hidden"}
                    </span>
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-muted-foreground text-xs">
                      Order #{menu.sort_order}
                    </span>
                    <span className="text-muted-foreground text-xs">•</span>
                    {menu.role_access_ids.length === 0 ? (
                      <span className="text-muted-foreground text-xs">
                        No roles assigned
                      </span>
                    ) : (
                      menu.role_access_ids.map((roleId) => (
                        <span
                          key={roleId}
                          className="bg-muted text-foreground rounded-full px-2 py-0.5 text-[11px] font-medium"
                        >
                          {roleMap.get(roleId) ?? `Role #${roleId}`}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-1 pl-7 sm:pl-0">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onPress={() => onEdit(menu)}
                  aria-label={`Edit ${menu.title}`}
                >
                  <HugeiconsIcon icon={PencilEdit01Icon} className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onPress={() => onDelete(menu)}
                  aria-label={`Delete ${menu.title}`}
                >
                  <HugeiconsIcon icon={Delete02Icon} className="size-4" />
                </Button>
              </div>
            </div>

            {children.length > 0 ? (
              <div className="border-border/70 mt-4 ml-4 flex flex-col gap-2 border-l pl-4 sm:ml-7">
                {children.map((child) => {
                  const isChildDragging = draggedItem?.id === child.id
                  const isChildDragOver =
                    dragOverId === child.id &&
                    draggedItem?.parentId === menu.id

                  return (
                    <div
                      key={child.id}
                      draggable={!isReordering}
                      onDragStart={(e) => handleDragStart(e, child)}
                      onDragOver={(e) => handleDragOver(e, child)}
                      onDrop={(e) => handleDrop(e, child)}
                      onDragEnd={handleDragEnd}
                      className={cn(
                        "bg-muted/45 flex flex-col justify-between gap-3 rounded-2xl p-3.5 transition-all sm:flex-row sm:items-center dark:border dark:border-border/70",
                        isChildDragging && "opacity-50",
                        isChildDragOver && "ring-primary/50 ring-2"
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <DragHandle />

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-medium">{child.title}</p>
                            {child.path ? (
                              <code className="bg-background/80 rounded-md px-2 py-0.5 text-xs">
                                {child.path}
                              </code>
                            ) : null}
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium",
                                child.is_active
                                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                  : "bg-muted text-muted-foreground"
                              )}
                            >
                              {child.is_active ? "Active" : "Hidden"}
                            </span>
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span className="text-muted-foreground text-xs">
                              Order #{child.sort_order}
                            </span>
                            <span className="text-muted-foreground text-xs">
                              •
                            </span>
                            {child.role_access_ids.length === 0 ? (
                              <span className="text-muted-foreground text-xs">
                                No roles assigned
                              </span>
                            ) : (
                              child.role_access_ids.map((roleId) => (
                                <span
                                  key={roleId}
                                  className="bg-background/80 text-foreground rounded-full px-2 py-0.5 text-[11px] font-medium"
                                >
                                  {roleMap.get(roleId) ?? `Role #${roleId}`}
                                </span>
                              ))
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-1 pl-7 sm:pl-0">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onPress={() => onEdit(child)}
                          aria-label={`Edit ${child.title}`}
                        >
                          <HugeiconsIcon
                            icon={PencilEdit01Icon}
                            className="size-4"
                          />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onPress={() => onDelete(child)}
                          aria-label={`Delete ${child.title}`}
                        >
                          <HugeiconsIcon
                            icon={Delete02Icon}
                            className="size-4"
                          />
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
