import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { CctvObject, CctvRecorder, CctvCamera } from '@/types'

export const cctvKeys = {
  all: ['cctv'] as const,
  objects: (workshopId: string) => [...cctvKeys.all, 'objects', workshopId] as const,
  recorders: (workshopId: string) => [...cctvKeys.all, 'recorders', workshopId] as const,
  cameras: (workshopId: string) => [...cctvKeys.all, 'cameras', workshopId] as const,
}

export function isVideoSurveillanceWorkshop(name?: string | null): boolean {
  return (name ?? '').trim().toLowerCase() === 'видеонаблюдение'
}

export function useCctvObjects(workshopId?: string) {
  return useQuery({
    queryKey: cctvKeys.objects(workshopId ?? ''),
    enabled: Boolean(workshopId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('cctv_objects')
        .select('*')
        .eq('workshop_id', workshopId!)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true })
      if (error) throw error
      return (data ?? []) as CctvObject[]
    },
  })
}

export function useCctvRecorders(workshopId?: string) {
  return useQuery({
    queryKey: cctvKeys.recorders(workshopId ?? ''),
    enabled: Boolean(workshopId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('cctv_recorders')
        .select('*')
        .eq('workshop_id', workshopId!)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true })
      if (error) throw error
      return (data ?? []) as CctvRecorder[]
    },
  })
}

export function useCctvCameras(workshopId?: string) {
  return useQuery({
    queryKey: cctvKeys.cameras(workshopId ?? ''),
    enabled: Boolean(workshopId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('cctv_cameras')
        .select('*')
        .eq('workshop_id', workshopId!)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true })
      if (error) throw error
      return (data ?? []) as CctvCamera[]
    },
  })
}

export function useCreateCctvObject() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { workshop_id: string; name: string; sort_order?: number }) => {
      const { data, error } = await supabase
        .from('cctv_objects')
        .insert({
          workshop_id: input.workshop_id,
          name: input.name.trim(),
          sort_order: input.sort_order ?? 0,
        })
        .select()
        .single()
      if (error) throw error
      return data as CctvObject
    },
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: cctvKeys.objects(created.workshop_id) })
    },
  })
}

export function useUpdateCctvObject() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string; workshop_id: string; name: string }) => {
      const { data, error } = await supabase
        .from('cctv_objects')
        .update({ name: input.name.trim() })
        .eq('id', input.id)
        .select()
        .single()
      if (error) throw error
      return data as CctvObject
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: cctvKeys.objects(vars.workshop_id) })
    },
  })
}

export function useDeleteCctvObject() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string; workshop_id: string }) => {
      const { error } = await supabase.from('cctv_objects').delete().eq('id', input.id)
      if (error) throw error
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: cctvKeys.objects(vars.workshop_id) })
      qc.invalidateQueries({ queryKey: cctvKeys.recorders(vars.workshop_id) })
      qc.invalidateQueries({ queryKey: cctvKeys.cameras(vars.workshop_id) })
    },
  })
}

export function useCreateCctvRecorder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      object_id: string
      workshop_id: string
      name: string
      ip_address?: string
      model?: string
      sort_order?: number
    }) => {
      const { data, error } = await supabase
        .from('cctv_recorders')
        .insert({
          object_id: input.object_id,
          workshop_id: input.workshop_id,
          name: input.name.trim(),
          ip_address: (input.ip_address ?? '').trim(),
          model: (input.model ?? '').trim(),
          sort_order: input.sort_order ?? 0,
        })
        .select()
        .single()
      if (error) throw error
      return data as CctvRecorder
    },
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: cctvKeys.recorders(created.workshop_id) })
    },
  })
}

export function useUpdateCctvRecorder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      workshop_id: string
      name: string
      ip_address?: string
      model?: string
    }) => {
      const { data, error } = await supabase
        .from('cctv_recorders')
        .update({
          name: input.name.trim(),
          ip_address: (input.ip_address ?? '').trim(),
          model: (input.model ?? '').trim(),
        })
        .eq('id', input.id)
        .select()
        .single()
      if (error) throw error
      return data as CctvRecorder
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: cctvKeys.recorders(vars.workshop_id) })
    },
  })
}

export function useDeleteCctvRecorder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string; workshop_id: string }) => {
      const { error } = await supabase.from('cctv_recorders').delete().eq('id', input.id)
      if (error) throw error
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: cctvKeys.recorders(vars.workshop_id) })
      qc.invalidateQueries({ queryKey: cctvKeys.cameras(vars.workshop_id) })
    },
  })
}

export function useCreateCctvCamera() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      object_id: string
      recorder_id: string
      workshop_id: string
      camera_number: string
      location: string
      ip_address: string
      camera_model: string
      sort_order?: number
    }) => {
      const { data, error } = await supabase
        .from('cctv_cameras')
        .insert({
          object_id: input.object_id,
          recorder_id: input.recorder_id,
          workshop_id: input.workshop_id,
          camera_number: input.camera_number.trim(),
          location: input.location.trim(),
          ip_address: input.ip_address.trim(),
          camera_model: input.camera_model.trim(),
          sort_order: input.sort_order ?? 0,
        })
        .select()
        .single()
      if (error) throw error
      return data as CctvCamera
    },
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: cctvKeys.cameras(created.workshop_id) })
    },
  })
}

export function useUpdateCctvCamera() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      workshop_id: string
      camera_number: string
      location: string
      ip_address: string
      camera_model: string
    }) => {
      const { data, error } = await supabase
        .from('cctv_cameras')
        .update({
          camera_number: input.camera_number.trim(),
          location: input.location.trim(),
          ip_address: input.ip_address.trim(),
          camera_model: input.camera_model.trim(),
        })
        .eq('id', input.id)
        .select()
        .single()
      if (error) throw error
      return data as CctvCamera
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: cctvKeys.cameras(vars.workshop_id) })
    },
  })
}

export function useDeleteCctvCamera() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string; workshop_id: string }) => {
      const { error } = await supabase.from('cctv_cameras').delete().eq('id', input.id)
      if (error) throw error
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: cctvKeys.cameras(vars.workshop_id) })
    },
  })
}
