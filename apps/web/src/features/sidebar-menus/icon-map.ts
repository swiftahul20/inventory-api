import {
  Activity01Icon,
  DashboardSquare01Icon,
  Layers01Icon,
  Menu01Icon,
  Settings01Icon,
  Shield01Icon,
  UserIcon,
  UserMultipleIcon,
} from "@hugeicons/core-free-icons"

export const SIDEBAR_ICON_MAP = {
  DashboardSquare01Icon,
  UserMultipleIcon,
  Menu01Icon,
  Shield01Icon,
  Settings01Icon,
  UserIcon,
  Activity01Icon,
  Layers01Icon,
} as const

export type SidebarIconName = keyof typeof SIDEBAR_ICON_MAP

export const SIDEBAR_ICON_OPTIONS: { value: SidebarIconName; label: string }[] = [
  { value: "DashboardSquare01Icon", label: "Dashboard" },
  { value: "UserMultipleIcon", label: "Users" },
  { value: "Menu01Icon", label: "Menu" },
  { value: "Shield01Icon", label: "Shield / Security" },
  { value: "Settings01Icon", label: "Settings" },
  { value: "Layers01Icon", label: "Layers" },
  { value: "UserIcon", label: "User" },
  { value: "Activity01Icon", label: "Activity" },
]

export function resolveSidebarIcon(name: string | null | undefined) {
  if (!name) return DashboardSquare01Icon
  return (
    SIDEBAR_ICON_MAP[name as SidebarIconName] ?? DashboardSquare01Icon
  )
}
