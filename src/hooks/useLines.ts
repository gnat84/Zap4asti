import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Line } from '@/types'
import { partKeys } from './useParts'
import { faultKeys } from './useFaults'
import { sectionKeys } from './useSections'
import { softDeleteEntity, trashKeys } from './useTrash'

export const lineKeys = {
  all: ['lines'] as const,
  lists: () => [...lineKeys.all, 'list'] as const,
  list: (workshopId: string) => [...lineKeys.lists(), workshopId] as const,
  sectionList: (sectionId: string) => [...lineKeys.lists(), 'section', sectionId] as const,
  details: () => [...lineKeys.all, 'detail'] as const,
  detail: (id: string) => [...lineKeys.details(), id] as const,
}

export function useAllLines() {
  return useQuery({
    queryKey: [...lineKeys.lists(), 'all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('lines')
        .select('*')
        .is('deleted_at', null)
        .order('name')
      if (error) {
        const fallback = await supabase.from('lines').select('*').order('name')
        if (fallback.error) throw fallback.error
        return ((fallback.data ?? []) as Line[]).filter((l) => !l.deleted_at)
      }
      return data as Line[]
    },
  })
}

export function useLines(workshopId: string | undefined) {
  return useQuery({
    queryKey: lineKeys.list(workshopId ?? ''),
    queryFn: async () => {
      if (!workshopId) return []
      const { data, error } = await supabase
        .from('lines')
        .select('*, created_by_user, updated_by_user')
        .eq('workshop_id', workshopId)
        .is('deleted_at', null)
        .order('name')
      if (error) {
        const fallback = await supabase
          .from('lines')
          .select('*')
          .eq('workshop_id', workshopId)
          .order('name')
        if (fallback.error) throw fallback.error
        return ((fallback.data ?? []) as Line[]).filter((l) => !l.deleted_at)
      }
      return data as Line[]
    },
    enabled: !!workshopId,
  })
}

export function useSectionLines(sectionId: string | undefined) {
  return useQuery({
    queryKey: lineKeys.sectionList(sectionId ?? ''),
    queryFn: async () => {
      if (!sectionId) return []
      const { data, error } = await supabase
        .from('lines')
        .select('*, created_by_user, updated_by_user')
        .eq('section_id', sectionId)
        .is('deleted_at', null)
        .order('name')
      if (error) {
        const fallback = await supabase
          .from('lines')
          .select('*')
          .eq('section_id', sectionId)
          .order('name')
        if (fallback.error) return [] as Line[]
        return ((fallback.data ?? []) as Line[]).filter((l) => !l.deleted_at)
      }
      return data as Line[]
    },
    enabled: !!sectionId,
  })
}

export function useLine(id: string | undefined) {
  return useQuery({
    queryKey: lineKeys.detail(id ?? ''),
    queryFn: async () => {
      if (!id) return null
      const { data, error } = await supabase
        .from('lines')
        .select('*, created_by_user, updated_by_user')
        .eq('id', id)
        .is('deleted_at', null)
        .single()
      if (error) {
        const fallback = await supabase
          .from('lines')
          .select('*')
          .eq('id', id)
          .single()
        if (fallback.error) throw fallback.error
        const row = fallback.data as Line
        return row.deleted_at ? null : row
      }
      return data as Line
    },
    enabled: !!id,
  })
}

function isMissingSectionColumnError(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false
  const msg = (error.message || '').toLowerCase()
  return (
    msg.includes('section_id') &&
    (msg.includes('schema cache') || msg.includes('column') || error.code === 'PGRST204' || error.code === '42703')
  )
}

function formatLineSectionError(error: { message?: string; code?: string }): Error {
  if (isMissingSectionColumnError(error)) {
    return new Error(
      "В таблице lines не найдена колонка section_id (или не обновлён кэш схемы Supabase). Выполните в SQL Editor: ALTER TABLE public.lines ADD COLUMN IF NOT EXISTS section_id UUID NULL REFERENCES public.sections(id) ON DELETE CASCADE; NOTIFY pgrst, 'reload schema';"
    )
  }
  return new Error(error.message || 'Ошибка при сохранении линии')
}

export function useCreateLine() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (line: Omit<Line, 'id' | 'created_at' | 'updated_at' | 'created_by_user' | 'updated_by_user'>) => {
      const { data: { user } } = await supabase.auth.getUser()
      const insertData = {
        ...line,
        created_by: line.created_by || user?.id || null,
      }
      const { data, error } = await supabase
        .from('lines')
        .insert(insertData)
        .select()
        .single()
      if (error) {
        if (isMissingSectionColumnError(error) && !line.section_id) {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { section_id: _ignored, ...withoutSection } = insertData
          const fallback = await supabase
            .from('lines')
            .insert(withoutSection)
            .select()
            .single()
          if (fallback.error) throw fallback.error
          return fallback.data as Line
        }
        throw formatLineSectionError(error)
      }
      return data as Line
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: lineKeys.all })
    },
  })
}

export function useUpdateLine() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<Line> & { id: string }) => {
      const { data: { user } } = await supabase.auth.getUser()
      // Remove fields that should not be overwritten on update
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { created_by, created_at, created_by_user, updated_by_user, ...cleanUpdates } = updates as Partial<Line> & {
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
        .from('lines')
        .update(updateData)
        .eq('id', id)
      if (error) {
        if (isMissingSectionColumnError(error) && !cleanUpdates.section_id) {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { section_id: _ignored, ...withoutSection } = updateData
          const fallback = await supabase
            .from('lines')
            .update(withoutSection)
            .eq('id', id)
          if (fallback.error) throw fallback.error
          return
        }
        throw formatLineSectionError(error)
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: lineKeys.all })
    },
  })
}

export function useDeleteLine() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id }: { id: string; workshopId: string }) => {
      await softDeleteEntity('line', id)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: lineKeys.all })
      queryClient.invalidateQueries({ queryKey: trashKeys.all })
    },
  })
}

export function useMoveLine() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      lineId,
      targetWorkshopId,
      targetSectionId,
    }: {
      lineId: string
      targetWorkshopId: string
      targetSectionId: string | null
    }) => {
      const { data: { user } } = await supabase.auth.getUser()
      const now = new Date().toISOString()

      const { error: lineErr } = await supabase
        .from('lines')
        .update({
          workshop_id: targetWorkshopId,
          section_id: targetSectionId,
          updated_by: user?.id || null,
          updated_at: now,
        })
        .eq('id', lineId)
      if (lineErr) {
        if (isMissingSectionColumnError(lineErr) && targetSectionId === null) {
          const fallback = await supabase
            .from('lines')
            .update({
              workshop_id: targetWorkshopId,
              updated_by: user?.id || null,
              updated_at: now,
            })
            .eq('id', lineId)
          if (fallback.error) throw fallback.error
        } else {
          throw formatLineSectionError(lineErr)
        }
      }

      const { error: partsErr } = await supabase
        .from('parts')
        .update({ workshop_id: targetWorkshopId })
        .eq('line_id', lineId)
      if (partsErr) throw partsErr

      const { error: faultsErr } = await supabase
        .from('faults')
        .update({ workshop_id: targetWorkshopId })
        .eq('line_id', lineId)
      if (faultsErr) throw faultsErr
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: lineKeys.all })
      queryClient.invalidateQueries({ queryKey: partKeys.all })
      queryClient.invalidateQueries({ queryKey: faultKeys.all })
      queryClient.invalidateQueries({ queryKey: sectionKeys.all })
    },
  })
}

export function useCopyLine() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      sourceLine,
      targetWorkshopId,
      targetSectionId,
      copyParts = true,
    }: {
      sourceLine: Line
      targetWorkshopId: string
      targetSectionId: string | null
      copyParts?: boolean
    }) => {
      const { data: { user } } = await supabase.auth.getUser()
      const userId = user?.id || null

      const newLinePayload = {
        name: `${sourceLine.name} (копия)`,
        description: sourceLine.description,
        workshop_id: targetWorkshopId,
        section_id: targetSectionId,
        inventory_number: sourceLine.inventory_number,
        photo_url: sourceLine.photo_url,
        photo_urls: sourceLine.photo_urls,
        file_url: sourceLine.file_url,
        file_urls: sourceLine.file_urls,
        manufacturer_label: sourceLine.manufacturer_label,
        manufacturer_photo_url: sourceLine.manufacturer_photo_url,
        panel_photo_url: sourceLine.panel_photo_url,
        panel_photo_urls: sourceLine.panel_photo_urls,
        credentials_enabled: sourceLine.credentials_enabled,
        credentials: sourceLine.credentials,
        created_by: userId,
        updated_by: null,
      }

      let newLine: Line | null = null
      const { data: insertedLine, error: lineErr } = await supabase
        .from('lines')
        .insert(newLinePayload)
        .select()
        .single()
      if (lineErr) {
        if (isMissingSectionColumnError(lineErr) && targetSectionId === null) {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { section_id: _ignored, ...withoutSection } = newLinePayload
          const fallback = await supabase
            .from('lines')
            .insert(withoutSection)
            .select()
            .single()
          if (fallback.error) throw fallback.error
          newLine = fallback.data as Line
        } else {
          throw formatLineSectionError(lineErr)
        }
      } else {
        newLine = insertedLine as Line
      }

      if (copyParts) {
        const { data: existingParts, error: fetchErr } = await supabase
          .from('parts')
          .select('*')
          .eq('line_id', sourceLine.id)
          .is('deleted_at', null)
        const partsRows = fetchErr
          ? ((await supabase.from('parts').select('*').eq('line_id', sourceLine.id)).data ?? []).filter(
              (p) => !p.deleted_at
            )
          : existingParts

        if (partsRows && partsRows.length > 0) {
          const clonedParts = partsRows.map((p) => ({
            name: p.name,
            model: p.model,
            description: p.description,
            photo_url: p.photo_url,
            photo_urls: p.photo_urls,
            file_url: p.file_url,
            file_urls: p.file_urls,
            link: p.link,
            in_stock: p.in_stock,
            inventory_number: p.inventory_number,
            storage_location: p.storage_location,
            scheme_name: p.scheme_name,
            is_ups: p.is_ups,
            is_battery: p.is_battery,
            battery_placement: p.battery_placement,
            battery_model: p.battery_model,
            battery_size: p.battery_size,
            battery_count: p.battery_count,
            battery_replacements: p.battery_replacements,
            battery_measurements: p.battery_measurements,
            has_image: p.has_image ?? false,
            images: p.images ?? null,
            workshop_id: targetWorkshopId,
            line_id: newLine.id,
            created_by: userId,
            updated_by: null,
          }))

          const { error: insertPartsErr } = await supabase
            .from('parts')
            .insert(clonedParts)
          if (insertPartsErr) throw insertPartsErr
        }
      }

      return newLine as Line
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: lineKeys.all })
      queryClient.invalidateQueries({ queryKey: partKeys.all })
      queryClient.invalidateQueries({ queryKey: sectionKeys.all })
    },
  })
}
