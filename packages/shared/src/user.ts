export interface UserDto {
  id: string
  name: string
  email: string
  email_verified: boolean
  role_access: number
  status: number
  created_at: string
  updated_at: string
}

export interface GetUsersQueryDto {
  page?: number
  limit?: number
  search?: string
  role_access?: number
  status?: number
}

export interface CreateUserDto {
  name: string
  email: string
  password?: string
  role_access?: number
  status?: number
}

export interface UpdateUserDto {
  name?: string
  email?: string
  password?: string
  role_access?: number
  status?: number
}
