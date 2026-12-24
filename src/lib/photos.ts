import { supabase } from './supabase'
import { compressImage } from './images'

const BUCKET = 'product-images'

// Uploads a photo and returns its public link
export async function uploadProductPhoto(productId: string, file: File) {
  const blob = await compressImage(file)
  const path = `${productId}/${Date.now()}.jpg`
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
  if (error) throw error
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

// Deletes the file behind a public link (used when a photo is replaced or removed)
export async function deleteProductPhoto(url: string) {
  const marker = `/${BUCKET}/`
  const i = url.indexOf(marker)
  if (i < 0) return
  await supabase.storage.from(BUCKET).remove([url.slice(i + marker.length)])
}

export function messageOf(err: unknown) {
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message)
  }
  return 'unknown error'
}
