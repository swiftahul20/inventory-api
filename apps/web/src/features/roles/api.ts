import type {
  CreateRoleDto,
  RoleAccessDto,
  UpdateRoleDto,
} from "@workspace/shared"

import { apiFetch } from "@/lib/api-client"

export const rolesApi = {
  async list() {
    const res = await apiFetch<RoleAccessDto[]>("/internal/roles")
    return res.data ?? []
  },

  async create(payload: CreateRoleDto) {
    const res = await apiFetch<RoleAccessDto>("/internal/roles", {
      method: "POST",
      body: JSON.stringify(payload),
    })
    return res.data!
  },

  async update(id: number, payload: UpdateRoleDto) {
    const res = await apiFetch<RoleAccessDto>(`/internal/roles/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    })
    return res.data!
  },

  async remove(id: number) {
    await apiFetch<null>(`/internal/roles/${id}`, {
      method: "DELETE",
    })
  },
}
