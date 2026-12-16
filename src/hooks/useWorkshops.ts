import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { softDeleteEntity, trashKeys } from './useTrash'
import type { Workshop } from '@/types'

export const workshopKeys = {
  all: ['workshops'] as const,
}

export function useWorkshops() {
  return useQuery({
    queryKey: workshopKeys.all,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('workshops')
        .select('*, created_by_user, updated_by_user')
        .is('deleted_at', null)
        .order('name')
      if (error) {
        // Fallback if computed columns or migration 029 (deleted_at) are not applied yet
        const fallback = await supabase
          .from('workshops')
          .select('*')
          .order('name')
        if (fallback.error) throw fallback.error
        return ((fallback.data ?? []) as Workshop[]).filter((w) => !w.deleted_at)
      }
      return data as Workshop[]
    },
  })
}

export function useWorkshop(id: string | undefined) {
  return useQuery({
    queryKey: [...workshopKeys.all, id],
    queryFn: async () => {
      if (!id) return null
      const { data, error } = await supabase
        .from('workshops')
        .select('*, created_by_user, updated_by_user')
        .eq('id', id)
        .is('deleted_at', null)
        .single()
      if (error) {
        const fallback = await supabase
          .from('workshops')
          .select('*')
          .eq('id', id)
          .single()
        if (fallback.error) throw fallback.error
        const row = fallback.data as Workshop
        return row.deleted_at ? null : row
      }
      return data as Workshop
    },
    enabled: !!id,
  })
}

export function useCreateWorkshop() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: string | { name: string; createdBy?: string | null }) => {
      const name = typeof payload === 'string' ? payload : payload.name
      const createdBy = typeof payload === 'string' ? undefined : payload.createdBy
      const { data: { user } } = await supabase.auth.getUser()
      const insertData: Record<string, unknown> = {
        name,
        created_by: createdBy || user?.id || null,
      }
      const { data, error } = await supabase
        .from('workshops')
        .insert(insertData)
        .select()
        .single()
      if (error) throw error
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workshopKeys.all })
    },
  })
}

export function useUpdateWorkshop() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, name, updatedBy }: { id: string; name: string; updatedBy?: string | null }) => {
      const { data: { user } } = await supabase.auth.getUser()
      const { error } = await supabase
        .from('workshops')
        .update({
          name,
          updated_by: updatedBy || user?.id || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workshopKeys.all })
    },
  })
}

export function useDeleteWorkshop() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await softDeleteEntity('workshop', id)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workshopKeys.all })
      queryClient.invalidateQueries({ queryKey: trashKeys.all })
    },
  })
}
