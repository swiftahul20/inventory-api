import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type {
  CreateSidebarMenuDto,
  ReorderSidebarMenusDto,
  UpdateSidebarMenuDto,
} from "@workspace/shared"

import { sidebarMenusApi } from "@/features/sidebar-menus/api"

export const sidebarMenuKeys = {
  all: ["sidebar-menus"] as const,
  list: () => [...sidebarMenuKeys.all, "list"] as const,
  my: () => [...sidebarMenuKeys.all, "my"] as const,
}

export function useSidebarMenusQuery(enabled = true) {
  return useQuery({
    queryKey: sidebarMenuKeys.list(),
    queryFn: () => sidebarMenusApi.list(),
    enabled,
  })
}

export function useMySidebarMenusQuery(enabled = true) {
  return useQuery({
    queryKey: sidebarMenuKeys.my(),
    queryFn: () => sidebarMenusApi.listMy(),
    enabled,
  })
}

export function useCreateSidebarMenuMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateSidebarMenuDto) =>
      sidebarMenusApi.create(payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: sidebarMenuKeys.all }),
  })
}

export function useUpdateSidebarMenuMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number
      payload: UpdateSidebarMenuDto
    }) => sidebarMenusApi.update(id, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: sidebarMenuKeys.all }),
  })
}

export function useReorderSidebarMenusMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: ReorderSidebarMenusDto) =>
      sidebarMenusApi.reorder(payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: sidebarMenuKeys.all }),
  })
}

export function useDeleteSidebarMenuMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => sidebarMenusApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: sidebarMenuKeys.all }),
  })
}
