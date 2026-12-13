// Keep image size/quality independent of storage capacity; photos persist in IndexedDB.
const MAX_EDGE = 1200

export function downscaleToDataUrl(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    let url: string | undefined
    let settled = false
    const finish = (result: string | null) => {
      if (settled) return
      settled = true
      try {
        if (url !== undefined) URL.revokeObjectURL(url)
      } finally {
        resolve(result)
      }
    }
    try {
      url = URL.createObjectURL(file)
      const img = new Image()
      img.onload = () => {
        let result: string | null = null
        try {
          const scale = Math.min(1, MAX_EDGE / Math.max(img.width, img.height))
          const canvas = document.createElement('canvas')
          canvas.width = Math.max(1, Math.round(img.width * scale))
          canvas.height = Math.max(1, Math.round(img.height * scale))
          const context = canvas.getContext('2d')
          if (context) {
            context.drawImage(img, 0, 0, canvas.width, canvas.height)
            result = canvas.toDataURL('image/jpeg', 0.7)
          }
        } catch {
          // Preparation, drawing and encoding can all fail. Settle the shared
          // save queue through the caller's existing retry path in every case.
        } finally {
          finish(result)
        }
      }
      img.onerror = () => finish(null)
      img.src = url
    } catch {
      finish(null)
    }
  })
}
