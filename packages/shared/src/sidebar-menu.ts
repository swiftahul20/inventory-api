export interface SidebarMenuDto {
  id: number
  parent_id: number | null
  title: string
  path: string | null
  icon: string | null
  sort_order: number
  is_active: boolean
  role_access_ids: number[]
  created_at: string
  updated_at: string
}

export interface CreateSidebarMenuDto {
  parent_id?: number | null
  title: string
  path?: string | null
  icon?: string | null
  sort_order?: number
  is_active?: boolean
  role_access_ids?: number[]
}

export interface UpdateSidebarMenuDto {
  parent_id?: number | null
  title?: string
  path?: string | null
  icon?: string | null
  sort_order?: number
  is_active?: boolean
  role_access_ids?: number[]
}

export interface ReorderSidebarMenuItemDto {
  id: number
  sort_order: number
  parent_id?: number | null
}

export interface ReorderSidebarMenusDto {
  items: ReorderSidebarMenuItemDto[]
}
