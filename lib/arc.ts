export const MOMENTS_PER_MONTH = 7
export const NOTE_LIMIT = 180
export const MAX_PHOTO_BYTES = 500_000
export const PHOTO_WARNING_BYTES = 800_000_000
export const PHOTO_STOP_BYTES = 900_000_000
export const PHOTO_RETENTION_MONTHS = 6
export const JULY_BACKFILL = '2026-07-01'

export type At7Moment = {
  id: string
  arc_id: string
  owner_id: string
  position: number
  storage_path: string
  note: string | null
  byte_size: number
  signedUrl?: string
}

export type MonthlyArc = {
  id: string
  owner_id: string
  month_start: string
  status: 'draft' | 'published'
  optional_analysis: string | null
  arc_moments?: At7Moment[]
  moments?: At7Moment[]
}

export type Circle = {
  id: string
  owner_id: string
  name: string
  timezone: string
  circle_members?: { id: string; name: string; email: string; status: 'invited' | 'active'; role: 'owner' | 'member' }[]
}

export const monthKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`

export const creationMonths = (date = new Date()) =>
  Array.from(new Set([monthKey(date), JULY_BACKFILL])).sort().reverse()

export const monthLabel = (value: string, includeYear = true) =>
  new Date(`${value}T12:00:00`).toLocaleDateString('en-US', {
    month: 'long',
    ...(includeYear ? { year: 'numeric' as const } : {}),
  })

export const revealLabel = (value: string) =>
  new Date(value).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  })

export const countdown = (value: string, now = Date.now()) => {
  const remaining = Math.max(0, new Date(value).getTime() - now)
  const days = Math.floor(remaining / 86_400_000)
  const hours = Math.floor((remaining % 86_400_000) / 3_600_000)
  const minutes = Math.floor((remaining % 3_600_000) / 60_000)
  return remaining === 0 ? 'Open now' : `${days}d ${hours}h ${minutes}m`
}

export async function compressImage(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file)
  let width = bitmap.width
  let height = bitmap.height
  const initialScale = Math.min(1, 1800 / Math.max(width, height))
  width = Math.max(1, Math.round(width * initialScale))
  height = Math.max(1, Math.round(height * initialScale))
  let quality = .86
  let blob: Blob | null = null

  for (let attempt = 0; attempt < 16; attempt += 1) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('This browser cannot prepare that photo.')
    context.drawImage(bitmap, 0, 0, width, height)
    blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality))
    if (blob && blob.size <= MAX_PHOTO_BYTES) break
    if (quality > .48) quality -= .08
    else {
      width = Math.max(640, Math.round(width * .84))
      height = Math.max(640, Math.round(height * .84))
      quality = .7
    }
  }
  bitmap.close()

  if (!blob || blob.size > MAX_PHOTO_BYTES) throw new Error(`${file.name} could not be reduced below 500 KB.`)
  return new File([blob], `${file.name.replace(/\.[^.]+$/, '')}.jpg`, { type: 'image/jpeg' })
}

export async function sha256(value: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(bytes)).map(byte => byte.toString(16).padStart(2, '0')).join('')
}

