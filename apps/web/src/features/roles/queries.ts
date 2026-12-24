import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type { CreateRoleDto, UpdateRoleDto } from "@workspace/shared"

import { rolesApi } from "@/features/roles/api"

export const roleKeys = {
  all: ["roles"] as const,
  list: () => [...roleKeys.all, "list"] as const,
}

export function useRolesQuery(enabled = true) {
  return useQuery({
    queryKey: roleKeys.list(),
    queryFn: () => rolesApi.list(),
    enabled,
  })
}

export function useCreateRoleMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateRoleDto) => rolesApi.create(payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: roleKeys.all }),
  })
}

export function useUpdateRoleMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: UpdateRoleDto }) =>
      rolesApi.update(id, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: roleKeys.all }),
  })
}

export function useDeleteRoleMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => rolesApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: roleKeys.all }),
  })
}
