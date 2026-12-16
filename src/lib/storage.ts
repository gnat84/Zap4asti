import { supabase } from './supabase'

export interface UploadProgressState {
  fileName: string
  currentIndex: number
  totalFiles: number
  percent: number
}

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export async function uploadToStorage(
  file: File,
  folder: string,
  bucket = 'parts-files',
  onProgress?: (percent: number) => void
): Promise<string | null> {
  const ext = file.name.includes('.') ? file.name.split('.').pop() : 'bin'
  const path = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`

  if (typeof XMLHttpRequest !== 'undefined' && supabaseUrl && supabaseAnonKey) {
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData.session?.access_token || supabaseAnonKey

    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open('POST', `${supabaseUrl}/storage/v1/object/${bucket}/${path}`)
      xhr.setRequestHeader('apikey', supabaseAnonKey)
      xhr.setRequestHeader('Authorization', `Bearer ${token}`)
      xhr.setRequestHeader('x-upsert', 'false')
      if (file.type) {
        xhr.setRequestHeader('Content-Type', file.type)
      }

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          const pct = Math.min(100, Math.max(0, Math.round((event.loaded / event.total) * 100)))
          onProgress?.(pct)
        }
      }

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress?.(100)
          resolve()
        } else {
          let errMsg = `Ошибка загрузки (HTTP ${xhr.status})`
          try {
            const parsed = JSON.parse(xhr.responseText)
            if (parsed?.message || parsed?.error) {
              errMsg = parsed.message || parsed.error
            }
          } catch {
            // ignore non-json body
          }
          reject(new Error(errMsg))
        }
      }

      xhr.onerror = () => reject(new Error('Ошибка сети при загрузке файла'))
      xhr.onabort = () => reject(new Error('Загрузка файла прервана'))
      xhr.send(file)
    })
  } else {
    onProgress?.(10)
    const { error } = await supabase.storage.from(bucket).upload(path, file)
    if (error) throw new Error(error.message)
    onProgress?.(100)
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(path)
  return data.publicUrl
}

export async function deleteFromStorage(url: string, bucket = 'parts-files'): Promise<void> {
  const path = url.split(`/${bucket}/`)[1]
  if (!path) return
  const { error } = await supabase.storage.from(bucket).remove([path])
  if (error) throw new Error(error.message)
}
