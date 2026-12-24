import type {
  CreateSidebarMenuDto,
  ReorderSidebarMenusDto,
  SidebarMenuDto,
  UpdateSidebarMenuDto,
} from "@workspace/shared"

import { apiFetch } from "@/lib/api-client"

export const sidebarMenusApi = {
  async list() {
    const res = await apiFetch<SidebarMenuDto[]>("/internal/sidebar-menus")
    return res.data ?? []
  },

  async listMy() {
    const res = await apiFetch<SidebarMenuDto[]>("/internal/sidebar-menus/my")
    return res.data ?? []
  },

  async create(payload: CreateSidebarMenuDto) {
    const res = await apiFetch<SidebarMenuDto>("/internal/sidebar-menus", {
      method: "POST",
      body: JSON.stringify(payload),
    })
    return res.data!
  },

  async update(id: number, payload: UpdateSidebarMenuDto) {
    const res = await apiFetch<SidebarMenuDto>(
      `/internal/sidebar-menus/${id}`,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      }
    )
    return res.data!
  },

  async reorder(payload: ReorderSidebarMenusDto) {
    await apiFetch<null>("/internal/sidebar-menus/reorder", {
      method: "PATCH",
      body: JSON.stringify(payload),
    })
  },

  async remove(id: number) {
    await apiFetch<null>(`/internal/sidebar-menus/${id}`, {
      method: "DELETE",
    })
  },
}
