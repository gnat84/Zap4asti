import type { UploadProgressState } from '@/lib/storage'

interface UploadProgressBarProps {
  progress: UploadProgressState | null
  className?: string
}

export function UploadProgressBar({ progress, className = '' }: UploadProgressBarProps) {
  if (!progress) return null

  const counterText =
    progress.totalFiles > 1 ? ` (${progress.currentIndex}/${progress.totalFiles})` : ''

  return (
    <div className={`p-2.5 bg-blue-50 border border-blue-200 rounded-lg ${className}`}>
      <div className="flex items-center justify-between gap-2 text-xs font-medium text-blue-800 mb-1.5">
        <span className="truncate">
          Загрузка{counterText}: {progress.fileName}
        </span>
        <span className="shrink-0 tabular-nums">{progress.percent}%</span>
      </div>
      <div className="w-full h-2 bg-blue-100 rounded-full overflow-hidden">
        <div
          className="h-full bg-blue-600 transition-all duration-150 ease-out rounded-full"
          style={{ width: `${progress.percent}%` }}
        />
      </div>
    </div>
  )
}
