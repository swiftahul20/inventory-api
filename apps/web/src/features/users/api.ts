import type {
  CreateUserDto,
  GetUsersQueryDto,
  UpdateUserDto,
  UserDto,
} from "@workspace/shared"

import { apiFetch } from "@/lib/api-client"

export const usersApi = {
  async list(params: GetUsersQueryDto = {}) {
    const searchParams = new URLSearchParams()
    if (params.page) searchParams.set("page", String(params.page))
    if (params.limit) searchParams.set("limit", String(params.limit))
    if (params.search?.trim()) searchParams.set("search", params.search.trim())
    if (params.role_access) {
      searchParams.set("role_access", String(params.role_access))
    }
    if (params.status) searchParams.set("status", String(params.status))

    const qs = searchParams.toString()
    const res = await apiFetch<UserDto[]>(
      `/internal/users${qs ? `?${qs}` : ""}`
    )
    const data = res.data ?? []
    return {
      data,
      meta: res.meta ?? {
        total: data.length,
        page: params.page ?? 1,
        limit: params.limit ?? 10,
        totalPages: 1,
      },
    }
  },

  async create(payload: CreateUserDto) {
    const res = await apiFetch<UserDto>("/internal/users", {
      method: "POST",
      body: JSON.stringify(payload),
    })
    return res.data!
  },

  async update(id: string, payload: UpdateUserDto) {
    const res = await apiFetch<UserDto>(`/internal/users/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    })
    return res.data!
  },

  async resetPassword(id: string) {
    const res = await apiFetch<UserDto>(`/internal/users/${id}/reset-password`, {
      method: "POST",
    })
    return res.data!
  },

  async remove(id: string) {
    await apiFetch<null>(`/internal/users/${id}`, {
      method: "DELETE",
    })
  },
}
