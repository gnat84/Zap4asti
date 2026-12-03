import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabase'

interface AutocompleteInputProps {
  label: string
  value: string
  onChange: (value: string) => void
  fieldName: 'name' | 'battery_model' | 'battery_size'
  enabled?: boolean
  placeholder?: string
  required?: boolean
  autoFocus?: boolean
}

export function AutocompleteInput({
  label,
  value,
  onChange,
  fieldName,
  enabled = true,
  placeholder,
  required = false,
  autoFocus = false,
}: AutocompleteInputProps) {
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)

  const fetchSuggestions = useCallback(
    async (query: string) => {
      const trimmed = query.trim()
      if (!enabled || trimmed.length < 2) {
        setSuggestions([])
        return
      }

      const { data, error } = await supabase
        .from('parts')
        .select(fieldName)
        .ilike(fieldName, `%${trimmed}%`)
        .not(fieldName, 'is', null)
        .limit(30)

      if (error || !data) {
        setSuggestions([])
        return
      }

      const rows = data as unknown as Array<Record<string, unknown>>
      const lower = trimmed.toLowerCase()
      const unique = Array.from(
        new Set(
          rows
            .map((row) => row[fieldName])
            .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
            .map((v) => v.trim())
        )
      )

      unique.sort((a, b) => {
        const aStarts = a.toLowerCase().startsWith(lower) ? 0 : 1
        const bStarts = b.toLowerCase().startsWith(lower) ? 0 : 1
        if (aStarts !== bStarts) return aStarts - bStarts
        return a.localeCompare(b, 'ru', { numeric: true, sensitivity: 'base' })
      })

      setSuggestions(unique.slice(0, 8))
    },
    [enabled, fieldName]
  )

  useEffect(() => {
    if (!enabled || value.trim().length < 2) {
      setSuggestions([])
      return
    }
    const timer = setTimeout(() => {
      void fetchSuggestions(value)
    }, 250)
    return () => clearTimeout(timer)
  }, [value, enabled, fetchSuggestions])

  return (
    <div className="relative">
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => {
          onChange(e.target.value)
          setShowSuggestions(true)
        }}
        onFocus={() => setShowSuggestions(true)}
        onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
        placeholder={placeholder}
        className="w-full px-3 py-2.5 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 text-base"
        required={required}
        autoFocus={autoFocus}
      />
      {showSuggestions && enabled && suggestions.length > 0 && (
        <div className="absolute z-20 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
          {suggestions.map((suggestion, i) => (
            <button
              key={i}
              type="button"
              onMouseDown={() => {
                onChange(suggestion)
                setShowSuggestions(false)
                setSuggestions([])
              }}
              className="w-full px-3 py-2 text-left text-sm hover:bg-blue-50 hover:text-blue-700 truncate"
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
