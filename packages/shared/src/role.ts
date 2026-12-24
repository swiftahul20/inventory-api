export interface RoleAccessDto {
  id: number
  name: string
  description: string | null
  created_at: string
  updated_at: string
}

export interface CreateRoleDto {
  name: string
  description?: string | null
}

export interface UpdateRoleDto {
  name?: string
  description?: string | null
}
