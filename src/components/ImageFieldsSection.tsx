import { Plus, Trash2, HardDrive } from 'lucide-react'
import { createEmptyPartImage } from '@/lib/utils'
import type { PartImageItem } from '@/types'

interface ImageFieldsSectionProps {
  images: PartImageItem[]
  onChange: (images: PartImageItem[]) => void
}

export function ImageFieldsSection({ images, onChange }: ImageFieldsSectionProps) {
  const updateItem = (index: number, patch: Partial<PartImageItem>) => {
    onChange(images.map((item, i) => (i === index ? { ...item, ...patch } : item)))
  }

  const removeItem = (index: number) => {
    onChange(images.filter((_, i) => i !== index))
  }

  const addItem = () => {
    onChange([...images, createEmptyPartImage()])
  }

  return (
    <div className="border border-indigo-200 bg-indigo-50/50 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-indigo-900">
          <HardDrive className="w-4 h-4 text-indigo-600" />
          <span>Образы и резервные копии ({images.length})</span>
        </div>
        <button
          type="button"
          onClick={addItem}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-xs font-medium"
        >
          <Plus className="w-3.5 h-3.5" />
          Добавить образ
        </button>
      </div>

      {images.length === 0 ? (
        <p className="text-xs text-indigo-700">Нажмите «Добавить образ», чтобы указать путь и дату создания.</p>
      ) : (
        <div className="space-y-3">
          {images.map((img, idx) => (
            <div key={img.id || idx} className="bg-white border border-indigo-200 rounded-lg p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-gray-500">Образ №{idx + 1}</span>
                <button
                  type="button"
                  onClick={() => removeItem(idx)}
                  className="p-1 text-red-400 hover:text-red-600 hover:bg-red-50 rounded"
                  title="Удалить образ"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Название / комментарий (необяз.)
                  </label>
                  <input
                    type="text"
                    value={img.name ?? ''}
                    onChange={(e) => updateItem(idx, { name: e.target.value })}
                    placeholder="Напр.: Образ ПЛК v1.2"
                    className="w-full px-2.5 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Дата создания
                  </label>
                  <input
                    type="date"
                    value={img.created_at ?? ''}
                    onChange={(e) => updateItem(idx, { created_at: e.target.value || null })}
                    className="w-full px-2.5 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Путь к образу *
                </label>
                <input
                  type="text"
                  value={img.path}
                  onChange={(e) => updateItem(idx, { path: e.target.value })}
                  placeholder="\\server\images\... или D:\Backups\... или https://..."
                  className="w-full px-2.5 py-2 border border-gray-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
