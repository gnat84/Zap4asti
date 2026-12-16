import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { softDeleteEntity, trashKeys } from './useTrash'
import type { Section } from '@/types'

export const sectionKeys = {
  all: ['sections'] as const,
  lists: () => [...sectionKeys.all, 'list'] as const,
  list: (workshopId: string) => [...sectionKeys.lists(), workshopId] as const,
  details: () => [...sectionKeys.all, 'detail'] as const,
  detail: (id: string) => [...sectionKeys.details(), id] as const,
}

export function useAllSections() {
  return useQuery({
    queryKey: [...sectionKeys.lists(), 'all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sections')
        .select('*')
        .is('deleted_at', null)
        .order('name')
      if (error) {
        const fallback = await supabase.from('sections').select('*').order('name')
        if (fallback.error) return [] as Section[]
        return ((fallback.data ?? []) as Section[]).filter((s) => !s.deleted_at)
      }
      return data as Section[]
    },
  })
}

export function useSections(workshopId: string | undefined) {
  return useQuery({
    queryKey: sectionKeys.list(workshopId ?? ''),
    queryFn: async () => {
      if (!workshopId) return []
      const { data, error } = await supabase
        .from('sections')
        .select('*, created_by_user, updated_by_user')
        .eq('workshop_id', workshopId)
        .is('deleted_at', null)
        .order('name')
      if (error) {
        const fallback = await supabase
          .from('sections')
          .select('*')
          .eq('workshop_id', workshopId)
          .order('name')
        if (fallback.error) return [] as Section[]
        return ((fallback.data ?? []) as Section[]).filter((s) => !s.deleted_at)
      }
      return data as Section[]
    },
    enabled: !!workshopId,
  })
}

export function useSection(id: string | undefined) {
  return useQuery({
    queryKey: sectionKeys.detail(id ?? ''),
    queryFn: async () => {
      if (!id) return null
      const { data, error } = await supabase
        .from('sections')
        .select('*, created_by_user, updated_by_user')
        .eq('id', id)
        .is('deleted_at', null)
        .single()
      if (error) {
        const fallback = await supabase
          .from('sections')
          .select('*')
          .eq('id', id)
          .single()
        if (fallback.error) throw fallback.error
        const row = fallback.data as Section
        return row.deleted_at ? null : row
      }
      return data as Section
    },
    enabled: !!id,
  })
}

export function useCreateSection() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: { name: string; workshop_id: string; created_by?: string | null }) => {
      const { data: { user } } = await supabase.auth.getUser()
      const insertData = {
        name: payload.name,
        workshop_id: payload.workshop_id,
        created_by: payload.created_by || user?.id || null,
      }
      const { data, error } = await supabase
        .from('sections')
        .insert(insertData)
        .select()
        .single()
      if (error) throw error
      return data as Section
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: sectionKeys.all })
    },
  })
}

export function useUpdateSection() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, name, updatedBy }: { id: string; name: string; updatedBy?: string | null }) => {
      const { data: { user } } = await supabase.auth.getUser()
      const { error } = await supabase
        .from('sections')
        .update({
          name,
          updated_by: updatedBy || user?.id || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: sectionKeys.all })
    },
  })
}

export function useDeleteSection() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id }: { id: string; workshopId: string }) => {
      await softDeleteEntity('section', id)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: sectionKeys.all })
      queryClient.invalidateQueries({ queryKey: trashKeys.all })
    },
  })
}
