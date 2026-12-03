import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { DEFAULT_BATTERY_THRESHOLDS } from '@/lib/batteries'
import type { BatteryThresholds } from '@/types'

const SETTINGS_KEY = 'battery_thresholds'

export const batterySettingsKeys = {
  thresholds: ['app_settings', SETTINGS_KEY] as const,
}

function normalizeThresholds(raw: unknown): BatteryThresholds {
  if (!raw || typeof raw !== 'object') return DEFAULT_BATTERY_THRESHOLDS
  const obj = raw as Record<string, unknown>
  const goodMin = Number(obj.good_min)
  const badMin = Number(obj.bad_min)
  if (
    Number.isFinite(goodMin) &&
    Number.isFinite(badMin) &&
    badMin > 0 &&
    badMin < goodMin &&
    goodMin <= 100
  ) {
    return { good_min: goodMin, bad_min: badMin }
  }
  return DEFAULT_BATTERY_THRESHOLDS
}

export function useBatteryThresholds() {
  return useQuery({
    queryKey: batterySettingsKeys.thresholds,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('app_settings')
        .select('value')
        .eq('key', SETTINGS_KEY)
        .maybeSingle()

      if (error || !data) {
        return DEFAULT_BATTERY_THRESHOLDS
      }
      return normalizeThresholds(data.value)
    },
  })
}

export function useUpdateBatteryThresholds() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (thresholds: BatteryThresholds) => {
      const { data: { user } } = await supabase.auth.getUser()
      const { error } = await supabase
        .from('app_settings')
        .upsert(
          {
            key: SETTINGS_KEY,
            value: thresholds,
            updated_by: user?.id ?? null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'key' }
        )
      if (error) throw new Error(error.message)
      return thresholds
    },
    onSuccess: (thresholds) => {
      queryClient.setQueryData(batterySettingsKeys.thresholds, thresholds)
      queryClient.invalidateQueries({ queryKey: batterySettingsKeys.thresholds })
    },
  })
}
