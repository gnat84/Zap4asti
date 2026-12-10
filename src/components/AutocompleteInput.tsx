import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabase'

interface AutocompleteInputProps {
  label: string
  value: string
  onChange: (value: string) => void
  fieldName: 'name' | 'model' | 'battery_model' | 'battery_size'
  enabled?: boolean
  minChars?: number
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
  minChars = 1,
  placeholder,
  required = false,
  autoFocus = false,
}: AutocompleteInputProps) {
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)

  const fetchSuggestions = useCallback(
    async (query: string) => {
      const trimmed = query.trim()
      if (!enabled || trimmed.length < minChars) {
        setSuggestions([])
        return
      }

      let req = supabase
        .from('parts')
        .select(fieldName)
        .not(fieldName, 'is', null)

      if (trimmed.length > 0) {
        req = req.ilike(fieldName, `%${trimmed}%`)
      }

      const { data, error } = await req.limit(50)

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
        if (lower) {
          const aStarts = a.toLowerCase().startsWith(lower) ? 0 : 1
          const bStarts = b.toLowerCase().startsWith(lower) ? 0 : 1
          if (aStarts !== bStarts) return aStarts - bStarts
        }
        return a.localeCompare(b, 'ru', { numeric: true, sensitivity: 'base' })
      })

      setSuggestions(unique.slice(0, minChars === 0 ? 15 : 8))
    },
    [enabled, fieldName, minChars]
  )

  useEffect(() => {
    if (!enabled || value.trim().length < minChars) {
      setSuggestions([])
      return
    }
    const timer = setTimeout(() => {
      void fetchSuggestions(value)
    }, 200)
    return () => clearTimeout(timer)
  }, [value, enabled, minChars, fetchSuggestions])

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
        onFocus={() => {
          setShowSuggestions(true)
          if (minChars === 0 && suggestions.length === 0) {
            void fetchSuggestions(value)
          }
        }}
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
