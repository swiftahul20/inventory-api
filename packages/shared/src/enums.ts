export const RoleAccess = {
  SUPER_ADMIN: 1,
  ADMIN: 2,
  USER: 3,
} as const

export type RoleAccess = (typeof RoleAccess)[keyof typeof RoleAccess]

export const UserStatus = {
  ACTIVE: 1,
  SUSPENDED: 2,
  INACTIVE: 3,
} as const

export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus]

export const ROLE_ACCESS_LABELS: Record<number, string> = {
  [RoleAccess.SUPER_ADMIN]: "Super Admin",
  [RoleAccess.ADMIN]: "Admin",
  [RoleAccess.USER]: "User",
}

export const USER_STATUS_LABELS: Record<number, string> = {
  [UserStatus.ACTIVE]: "Active",
  [UserStatus.SUSPENDED]: "Suspended",
  [UserStatus.INACTIVE]: "Inactive",
}
