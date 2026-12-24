import { HugeiconsIcon } from "@hugeicons/react"
import { Search01Icon } from "@hugeicons/core-free-icons"
import { UserStatus as UserStatusCode } from "@workspace/shared"
import { cn } from "@workspace/ui/lib/utils"
import { Button } from "@workspace/ui/components/button"
import { Select } from "@workspace/ui/components/select"

const STATUS_FILTERS: Array<{ label: string; value: number | "All" }> = [
  { label: "All", value: "All" },
  { label: "Active", value: UserStatusCode.ACTIVE },
  { label: "Suspended", value: UserStatusCode.SUSPENDED },
  { label: "Inactive", value: UserStatusCode.INACTIVE },
]

interface UsersFiltersProps {
  searchInput: string
  onSearchInputChange: (value: string) => void
  onSearchSubmit: () => void
  statusFilter: number | "All"
  onStatusFilterChange: (value: number | "All") => void
  roleFilter: number | "All"
  onRoleFilterChange: (value: number | "All") => void
  roleOptions: Array<{ id: number; name: string }>
}

export function UsersFilters({
  searchInput,
  onSearchInputChange,
  onSearchSubmit,
  statusFilter,
  onStatusFilterChange,
  roleFilter,
  onRoleFilterChange,
  roleOptions,
}: UsersFiltersProps) {
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-1 flex-wrap items-center gap-2 lg:max-w-xl">
        <div className="relative min-w-52 flex-1">
          <HugeiconsIcon
            icon={Search01Icon}
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
          />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => onSearchInputChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                onSearchSubmit()
              }
            }}
            placeholder="Search name or email..."
            className="border-input bg-background placeholder:text-muted-foreground focus:border-ring h-9 w-full rounded-xl border pr-3 pl-9 text-sm outline-none"
          />
        </div>

        <Select
          value={String(statusFilter)}
          onChange={(e) =>
            onStatusFilterChange(
              e.target.value === "All" ? "All" : Number(e.target.value)
            )
          }
          aria-label="Filter by status"
          className="text-xs"
        >
          {STATUS_FILTERS.map((option) => (
            <option key={option.label} value={String(option.value)}>
              Status: {option.label}
            </option>
          ))}
        </Select>

        <Button
          type="button"
          variant="outline"
          className="h-9 px-3.5"
          onPress={onSearchSubmit}
        >
          <HugeiconsIcon icon={Search01Icon} className="size-4" />
          <span>Search</span>
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="bg-muted flex items-center gap-1 rounded-xl p-1">
          <button
            type="button"
            onClick={() => onRoleFilterChange("All")}
            className={cn(
              "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
              roleFilter === "All"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            All
          </button>
          {roleOptions.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => onRoleFilterChange(option.id)}
              className={cn(
                "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                roleFilter === option.id
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {option.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
