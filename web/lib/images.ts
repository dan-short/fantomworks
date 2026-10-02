import legacyPhotos from './legacy-photos.json'
import type { Submission } from './types'

export const UPLOADS_BASE =
  process.env.NEXT_PUBLIC_UPLOADS_BASE_URL ?? 'https://projects.fantomworks.com/uploads/'

export const PHOTO_BUCKET = 'submission-photos'

const LEGACY_PHOTOS = new Set<string>(legacyPhotos)

export const isImageFile = (name: string) => /\.(jpe?g|png|gif|webp|heic|bmp)$/i.test(name)

export function storageKey(value: string): string | null {
  if (value.startsWith(`${PHOTO_BUCKET}/`)) return value.slice(PHOTO_BUCKET.length + 1)
  const marker = `/storage/v1/object/public/${PHOTO_BUCKET}/`
  const i = value.indexOf(marker)
  if (i !== -1) return value.slice(i + marker.length)
  return null
}

export function resolvePhotoUrl(value: string): string | null {
  if (!value) return null
  if (/^https?:\/\//i.test(value) || value.startsWith('blob:') || value.startsWith('data:')) {
    return value
  }
  if (storageKey(value)) return null
  if (isImageFile(value) && LEGACY_PHOTOS.has(value)) return UPLOADS_BASE + value
  return null
}

export function leadPhotos(lead: Pick<Submission, 'images' | 'image_urls'>): { value: string; url: string | null }[] {
  return (lead.images ?? [])
    .map((value, i) => ({ value, url: lead.image_urls?.[i] || resolvePhotoUrl(value) }))
    .filter(({ value, url }) => url || !isImageFile(value) || storageKey(value))
}
