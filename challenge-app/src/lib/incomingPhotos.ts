import type { ParsedBackup } from './backup'

// Import-only: structural parsing also serves on-disk recovery, whose original
// bytes must remain exportable even when a browser cannot decode a saved photo.
export async function incomingPhotosReadable(backup: ParsedBackup): Promise<boolean> {
  const photos = backup.kind === 'v2' ? Object.values(backup.photos)
    : Object.values(backup.v1.days).flatMap(day => typeof day.photo === 'string' ? [day.photo] : [])
  for (const source of photos) {
    let image: HTMLImageElement | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      image = new Image()
      image.decoding = 'async'
      image.src = source // parseBackup permits only supported image data URLs.
      const decoded = await Promise.race([
        image.decode().then(() => true, () => false),
        new Promise<false>(resolve => { timer = setTimeout(() => resolve(false), 10_000) }),
      ])
      if (!decoded || image.naturalWidth < 1 || image.naturalHeight < 1) return false
    } catch {
      return false
    } finally {
      clearTimeout(timer)
      // Release this decoded image before starting the next one. Do not resize
      // or rewrite imported bytes; portable backup fidelity stays unchanged.
      if (image) image.removeAttribute('src')
    }
  }
  return true
}
