import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { softDeleteEntity, trashKeys } from './useTrash'
import type { Part } from '@/types'
import type { UpsPartWithLocation } from '@/lib/batteries'

export interface ImagePartWithLocation extends Part {
  workshop_name?: string
  section_id?: string | null
  section_name?: string
  line_name?: string
}

export const partKeys = {
  all: ['parts'] as const,
  lists: () => [...partKeys.all, 'list'] as const,
  list: (lineId: string) => [...partKeys.lists(), lineId] as const,
  ups: () => [...partKeys.all, 'ups'] as const,
  images: () => [...partKeys.all, 'images'] as const,
  details: () => [...partKeys.all, 'detail'] as const,
  detail: (id: string) => [...partKeys.details(), id] as const,
}

export function useAllImagesParts() {
  return useQuery({
    queryKey: partKeys.images(),
    queryFn: async () => {
      let { data, error } = await supabase
        .from('parts')
        .select('*, workshops(name), lines(name, section_id, sections(name))')
        .eq('has_image', true)
        .is('deleted_at', null)
        .order('name')
      if (error) {
        const fallback = await supabase
          .from('parts')
          .select('*, workshops(name), lines(name)')
          .eq('has_image', true)
          .order('name')
        if (fallback.error) return [] as ImagePartWithLocation[]
        data = fallback.data
        error = null
      }
      return (data ?? [])
        .filter((row) => !(row as Part).deleted_at)
        .map((row) => {
          const typed = row as Part & {
            workshops?: { name?: string } | null
            lines?: { name?: string; section_id?: string | null; sections?: { name?: string } | null } | null
          }
          return {
            ...typed,
            workshop_name: typed.workshops?.name,
            section_id: typed.lines?.section_id ?? null,
            section_name: typed.lines?.sections?.name,
            line_name: typed.lines?.name,
          } as ImagePartWithLocation
        })
    },
  })
}

export function useUpsParts() {
  return useQuery({
    queryKey: partKeys.ups(),
    queryFn: async () => {
      let { data, error } = await supabase
        .from('parts')
        .select('*, workshops(name), lines(name)')
        .or('is_ups.eq.true,is_battery.eq.true')
        .is('deleted_at', null)
        .order('battery_size', { ascending: true, nullsFirst: false })
        .order('battery_model', { ascending: true, nullsFirst: false })
      if (error) {
        // Fallback if migration 025 or 029 is not applied yet
        const fallback = await supabase
          .from('parts')
          .select('*, workshops(name), lines(name)')
          .eq('is_ups', true)
          .order('battery_size', { ascending: true, nullsFirst: false })
          .order('battery_model', { ascending: true, nullsFirst: false })
        if (fallback.error) throw fallback.error
        data = fallback.data
        error = null
      }
      return (data ?? [])
        .filter((row) => !(row as Part).deleted_at)
        .map((row) => {
          const typed = row as Part & { workshops?: { name?: string } | null; lines?: { name?: string } | null }
          return {
            ...typed,
            workshop_name: typed.workshops?.name,
            line_name: typed.lines?.name,
          } as UpsPartWithLocation
        })
    },
  })
}

export function useParts(lineId: string | undefined) {
  return useQuery({
    queryKey: partKeys.list(lineId ?? ''),
    queryFn: async () => {
      if (!lineId) return []
      const { data, error } = await supabase
        .from('parts')
        .select('*, created_by_user, updated_by_user')
        .eq('line_id', lineId)
        .is('deleted_at', null)
        .order('name')
      if (error) {
        const fallback = await supabase
          .from('parts')
          .select('*')
          .eq('line_id', lineId)
          .order('name')
        if (fallback.error) throw fallback.error
        return ((fallback.data ?? []) as Part[]).filter((p) => !p.deleted_at)
      }
      return data as Part[]
    },
    enabled: !!lineId,
  })
}

export function usePart(id: string | undefined) {
  return useQuery({
    queryKey: partKeys.detail(id ?? ''),
    queryFn: async () => {
      if (!id) return null
      const { data, error } = await supabase
        .from('parts')
        .select('*, created_by_user, updated_by_user')
        .eq('id', id)
        .is('deleted_at', null)
        .single()
      if (error) {
        const fallback = await supabase
          .from('parts')
          .select('*')
          .eq('id', id)
          .single()
        if (fallback.error) throw fallback.error
        const row = fallback.data as Part
        return row.deleted_at ? null : row
      }
      return data as Part
    },
    enabled: !!id,
  })
}

export function useCreatePart() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (part: Omit<Part, 'id' | 'created_at' | 'updated_at' | 'created_by_user' | 'updated_by_user'>) => {
      const { data: { user } } = await supabase.auth.getUser()
      const insertData = {
        ...part,
        created_by: part.created_by || user?.id || null,
      }
      const { data, error } = await supabase
        .from('parts')
        .insert(insertData)
        .select()
        .single()
      if (error) {
        const msg = (error.message || '').toLowerCase()
        if ((msg.includes('has_image') || msg.includes('images')) && !part.has_image) {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { has_image: _hi, images: _im, ...withoutImages } = insertData
          const fallback = await supabase
            .from('parts')
            .insert(withoutImages)
            .select()
            .single()
          if (fallback.error) throw fallback.error
          return fallback.data
        }
        throw error
      }
      return data
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: partKeys.list(variables.line_id) })
      queryClient.invalidateQueries({ queryKey: partKeys.ups() })
      queryClient.invalidateQueries({ queryKey: partKeys.images() })
    },
  })
}

export function useUpdatePart() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<Part> & { id: string }) => {
      const { data: { user } } = await supabase.auth.getUser()
      // Remove fields that should not be overwritten on update
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { created_by, created_at, created_by_user, updated_by_user, ...cleanUpdates } = updates as Partial<Part> & {
        created_by?: string | null
        created_at?: string
        created_by_user?: unknown
        updated_by_user?: unknown
      }

      const updateData = {
        ...cleanUpdates,
        updated_by: updates.updated_by || user?.id || null,
        updated_at: new Date().toISOString(),
      }

      const { error } = await supabase
        .from('parts')
        .update(updateData)
        .eq('id', id)
      if (error) {
        const msg = (error.message || '').toLowerCase()
        if ((msg.includes('has_image') || msg.includes('images')) && !cleanUpdates.has_image) {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { has_image: _hi, images: _im, ...withoutImages } = updateData
          const fallback = await supabase
            .from('parts')
            .update(withoutImages)
            .eq('id', id)
          if (fallback.error) throw fallback.error
          return
        }
        throw error
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: partKeys.all })
    },
  })
}

export function useDeletePart() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id }: { id: string; lineId: string }) => {
      await softDeleteEntity('part', id)
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: partKeys.list(variables.lineId) })
      queryClient.invalidateQueries({ queryKey: partKeys.ups() })
      queryClient.invalidateQueries({ queryKey: partKeys.images() })
      queryClient.invalidateQueries({ queryKey: trashKeys.all })
    },
  })
}

export function useCopyPart() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      sourcePart,
      targetWorkshopId,
      targetLineId,
    }: {
      sourcePart: Part
      targetWorkshopId: string
      targetLineId: string
    }) => {
      const { data: { user } } = await supabase.auth.getUser()
      const payload = {
        name: `${sourcePart.name} (копия)`,
        model: sourcePart.model,
        description: sourcePart.description,
        photo_url: sourcePart.photo_url,
        photo_urls: sourcePart.photo_urls,
        file_url: sourcePart.file_url,
        file_urls: sourcePart.file_urls,
        link: sourcePart.link,
        in_stock: sourcePart.in_stock,
        inventory_number: sourcePart.inventory_number,
        storage_location: sourcePart.storage_location,
        scheme_name: sourcePart.scheme_name,
        is_ups: sourcePart.is_ups,
        is_battery: sourcePart.is_battery,
        battery_placement: sourcePart.battery_placement,
        battery_model: sourcePart.battery_model,
        battery_size: sourcePart.battery_size,
        battery_count: sourcePart.battery_count,
        battery_replacements: sourcePart.battery_replacements,
        battery_measurements: sourcePart.battery_measurements,
        has_image: sourcePart.has_image ?? false,
        images: sourcePart.images ?? null,
        workshop_id: targetWorkshopId,
        line_id: targetLineId,
        created_by: user?.id || null,
        updated_by: null,
      }

      const { data, error } = await supabase
        .from('parts')
        .insert(payload)
        .select()
        .single()
      if (error) throw error
      return data as Part
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: partKeys.all })
    },
  })
}
