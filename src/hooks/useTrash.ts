import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { deleteFromStorage } from '@/lib/storage'
import type { TrashEntityType, TrashItem } from '@/types'

export const trashKeys = {
  all: ['trash'] as const,
}

export async function softDeleteEntity(entityType: TrashEntityType, itemId: string): Promise<void> {
  const { error } = await supabase.rpc('soft_delete_item', {
    entity_type: entityType,
    item_id: itemId,
  })
  if (error) throw new Error(error.message)
}

async function cleanupStorageUrls(urls: unknown) {
  if (!Array.isArray(urls) || urls.length === 0) return
  for (const url of urls) {
    if (typeof url === 'string' && url.includes('/parts-files/')) {
      await deleteFromStorage(url).catch(() => {})
    }
  }
}

export function getDaysLeftInTrash(expiresAt: string, nowMs: number = Date.now()): number {
  const diff = new Date(expiresAt).getTime() - nowMs
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)))
}

export function formatTrashEntityLabel(type: TrashEntityType): string {
  switch (type) {
    case 'workshop':
      return 'Цех'
    case 'section':
      return 'Участок'
    case 'line':
      return 'Линия'
    case 'part':
      return 'Запчасть'
    case 'fault':
      return 'Неисправность'
  }
}

export function useTrashItems(enabled = true) {
  return useQuery({
    queryKey: trashKeys.all,
    enabled,
    queryFn: async () => {
      // Purge expired (> 30 days) items before loading trash
      const purgeRes = await supabase.rpc('purge_expired_trash')
      if (!purgeRes.error && purgeRes.data?.storage_urls) {
        await cleanupStorageUrls(purgeRes.data.storage_urls)
      }

      const { data, error } = await supabase.rpc('get_trash_items')
      if (error) throw new Error(error.message)
      return (Array.isArray(data) ? data : []) as TrashItem[]
    },
  })
}

export function useRestoreTrashItem() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ entityType, itemId }: { entityType: TrashEntityType; itemId: string }) => {
      const { error } = await supabase.rpc('restore_from_trash', {
        entity_type: entityType,
        item_id: itemId,
      })
      if (error) throw new Error(error.message)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: trashKeys.all })
      queryClient.invalidateQueries({ queryKey: ['workshops'] })
      queryClient.invalidateQueries({ queryKey: ['sections'] })
      queryClient.invalidateQueries({ queryKey: ['lines'] })
      queryClient.invalidateQueries({ queryKey: ['parts'] })
      queryClient.invalidateQueries({ queryKey: ['faults'] })
    },
  })
}

export function useHardDeleteTrashItem() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ entityType, itemId }: { entityType: TrashEntityType; itemId: string }) => {
      const { data, error } = await supabase.rpc('hard_delete_from_trash', {
        entity_type: entityType,
        item_id: itemId,
      })
      if (error) throw new Error(error.message)
      if (data?.storage_urls) {
        await cleanupStorageUrls(data.storage_urls)
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: trashKeys.all })
      queryClient.invalidateQueries({ queryKey: ['workshops'] })
      queryClient.invalidateQueries({ queryKey: ['sections'] })
      queryClient.invalidateQueries({ queryKey: ['lines'] })
      queryClient.invalidateQueries({ queryKey: ['parts'] })
      queryClient.invalidateQueries({ queryKey: ['faults'] })
    },
  })
}
