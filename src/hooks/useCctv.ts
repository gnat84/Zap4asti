import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type {
  CctvObject,
  CctvRecorder,
  CctvCamera,
  CctvSwitch,
  CctvAntenna,
} from '@/types'

export const cctvKeys = {
  all: ['cctv'] as const,
  objects: (workshopId: string) => [...cctvKeys.all, 'objects', workshopId] as const,
  recorders: (workshopId: string) => [...cctvKeys.all, 'recorders', workshopId] as const,
  cameras: (workshopId: string) => [...cctvKeys.all, 'cameras', workshopId] as const,
  switches: (workshopId: string) => [...cctvKeys.all, 'switches', workshopId] as const,
  antennas: (workshopId: string) => [...cctvKeys.all, 'antennas', workshopId] as const,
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

export function useCctvSwitches(workshopId?: string) {
  return useQuery({
    queryKey: cctvKeys.switches(workshopId ?? ''),
    enabled: Boolean(workshopId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('cctv_switches')
        .select('*')
        .eq('workshop_id', workshopId!)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true })
      if (error) throw error
      return (data ?? []) as CctvSwitch[]
    },
  })
}

export function useCctvAntennas(workshopId?: string) {
  return useQuery({
    queryKey: cctvKeys.antennas(workshopId ?? ''),
    enabled: Boolean(workshopId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('cctv_antennas')
        .select('*')
        .eq('workshop_id', workshopId!)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true })
      if (error) throw error
      return (data ?? []) as CctvAntenna[]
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
      qc.invalidateQueries({ queryKey: cctvKeys.switches(vars.workshop_id) })
      qc.invalidateQueries({ queryKey: cctvKeys.antennas(vars.workshop_id) })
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
      serial_number?: string
      ip_address?: string
      model?: string
      channels_total?: number | null
      sort_order?: number
    }) => {
      const { data, error } = await supabase
        .from('cctv_recorders')
        .insert({
          object_id: input.object_id,
          workshop_id: input.workshop_id,
          name: input.name.trim(),
          serial_number: (input.serial_number ?? '').trim(),
          ip_address: (input.ip_address ?? '').trim(),
          model: (input.model ?? '').trim(),
          channels_total: input.channels_total ?? null,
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
      serial_number?: string
      ip_address?: string
      model?: string
      channels_total?: number | null
      object_id?: string
    }) => {
      const patch: Record<string, unknown> = {
        name: input.name.trim(),
        serial_number: (input.serial_number ?? '').trim(),
        ip_address: (input.ip_address ?? '').trim(),
        model: (input.model ?? '').trim(),
        channels_total: input.channels_total ?? null,
      }
      if (input.object_id) patch.object_id = input.object_id
      const { data, error } = await supabase
        .from('cctv_recorders')
        .update(patch)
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

export function useMoveCctvRecorder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string; workshop_id: string; target_object_id: string }) => {
      const { error: recErr } = await supabase
        .from('cctv_recorders')
        .update({ object_id: input.target_object_id })
        .eq('id', input.id)
      if (recErr) throw recErr
      const { error: camErr } = await supabase
        .from('cctv_cameras')
        .update({ object_id: input.target_object_id })
        .eq('recorder_id', input.id)
      if (camErr) throw camErr
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: cctvKeys.recorders(vars.workshop_id) })
      qc.invalidateQueries({ queryKey: cctvKeys.cameras(vars.workshop_id) })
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
      power_connection?: string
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
          power_connection: (input.power_connection ?? '').trim(),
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
      power_connection?: string
      object_id?: string
      recorder_id?: string
    }) => {
      const patch: Record<string, unknown> = {
        camera_number: input.camera_number.trim(),
        location: input.location.trim(),
        ip_address: input.ip_address.trim(),
        camera_model: input.camera_model.trim(),
        power_connection: (input.power_connection ?? '').trim(),
      }
      if (input.object_id) patch.object_id = input.object_id
      if (input.recorder_id) patch.recorder_id = input.recorder_id
      const { data, error } = await supabase
        .from('cctv_cameras')
        .update(patch)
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

export function useCreateCctvSwitch() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      object_id: string
      workshop_id: string
      name: string
      location: string
      ip_address: string
      model: string
      ports_info: string
      sort_order?: number
    }) => {
      const { data, error } = await supabase
        .from('cctv_switches')
        .insert({
          object_id: input.object_id,
          workshop_id: input.workshop_id,
          name: input.name.trim(),
          location: input.location.trim(),
          ip_address: input.ip_address.trim(),
          model: input.model.trim(),
          ports_info: input.ports_info.trim(),
          sort_order: input.sort_order ?? 0,
        })
        .select()
        .single()
      if (error) throw error
      return data as CctvSwitch
    },
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: cctvKeys.switches(created.workshop_id) })
    },
  })
}

export function useUpdateCctvSwitch() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      workshop_id: string
      name: string
      location: string
      ip_address: string
      model: string
      ports_info: string
      object_id?: string
    }) => {
      const patch: Record<string, unknown> = {
        name: input.name.trim(),
        location: input.location.trim(),
        ip_address: input.ip_address.trim(),
        model: input.model.trim(),
        ports_info: input.ports_info.trim(),
      }
      if (input.object_id) patch.object_id = input.object_id
      const { data, error } = await supabase
        .from('cctv_switches')
        .update(patch)
        .eq('id', input.id)
        .select()
        .single()
      if (error) throw error
      return data as CctvSwitch
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: cctvKeys.switches(vars.workshop_id) })
    },
  })
}

export function useDeleteCctvSwitch() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string; workshop_id: string }) => {
      const { error } = await supabase.from('cctv_switches').delete().eq('id', input.id)
      if (error) throw error
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: cctvKeys.switches(vars.workshop_id) })
    },
  })
}

export function useCreateCctvAntenna() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      object_id: string
      workshop_id: string
      name: string
      role_type: string
      ip_address: string
      model: string
      direction_link: string
      location: string
      sort_order?: number
    }) => {
      const { data, error } = await supabase
        .from('cctv_antennas')
        .insert({
          object_id: input.object_id,
          workshop_id: input.workshop_id,
          name: input.name.trim(),
          role_type: input.role_type.trim(),
          ip_address: input.ip_address.trim(),
          model: input.model.trim(),
          direction_link: input.direction_link.trim(),
          location: input.location.trim(),
          sort_order: input.sort_order ?? 0,
        })
        .select()
        .single()
      if (error) throw error
      return data as CctvAntenna
    },
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: cctvKeys.antennas(created.workshop_id) })
    },
  })
}

export function useUpdateCctvAntenna() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      workshop_id: string
      name: string
      role_type: string
      ip_address: string
      model: string
      direction_link: string
      location: string
      object_id?: string
    }) => {
      const patch: Record<string, unknown> = {
        name: input.name.trim(),
        role_type: input.role_type.trim(),
        ip_address: input.ip_address.trim(),
        model: input.model.trim(),
        direction_link: input.direction_link.trim(),
        location: input.location.trim(),
      }
      if (input.object_id) patch.object_id = input.object_id
      const { data, error } = await supabase
        .from('cctv_antennas')
        .update(patch)
        .eq('id', input.id)
        .select()
        .single()
      if (error) throw error
      return data as CctvAntenna
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: cctvKeys.antennas(vars.workshop_id) })
    },
  })
}

export function useDeleteCctvAntenna() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string; workshop_id: string }) => {
      const { error } = await supabase.from('cctv_antennas').delete().eq('id', input.id)
      if (error) throw error
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: cctvKeys.antennas(vars.workshop_id) })
    },
  })
}
