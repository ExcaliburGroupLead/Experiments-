// Images live only in this browser. Scope to the same account as the cloud record.
function vault(scope: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('summit-photos-' + scope, 1)
    req.onupgradeneeded = () => req.result.createObjectStore('photos')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
export async function getPhotos(scope: string): Promise<Record<string, string>> {
  const db = await vault(scope)
  return new Promise((resolve, reject) => {
    const tx = db.transaction('photos'),
      photos: Record<string, string> = {}
    const req = tx.objectStore('photos').openCursor()
    req.onsuccess = () => {
      const row = req.result
      if (row) {
        photos[String(row.key)] = row.value
        row.continue()
      }
    }
    tx.oncomplete = () => {
      db.close()
      resolve(photos)
    }
    tx.onabort = () => {
      db.close()
      reject(tx.error)
    }
  })
}
export async function storePhotos(scope: string, photos: Record<string, string | null>) {
  const db = await vault(scope)
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('photos', 'readwrite')
    const store = tx.objectStore('photos')
    Object.entries(photos).forEach(([key, value]) => {
      if (value) store.put(value, key)
      else store.delete(key)
    })
    tx.oncomplete = () => {
      db.close()
      resolve()
    }
    tx.onabort = () => {
      db.close()
      reject(tx.error)
    }
  })
}
export async function verifyPhotos(photos: Record<string, string>) {
  for (const [key, src] of Object.entries(photos)) {
    if (!/^[\w-]+:\d{4}-\d\d-\d\d$/.test(key) || src.length > 8000000) throw Error('Invalid image')
    const im = new Image()
    im.src = src
    await im.decode()
    if (!im.width || !im.height) throw Error('Invalid image')
  }
}
export function download(filename: string, text: string, type = 'application/json') {
  const a = document.createElement('a')
  const href = URL.createObjectURL(new Blob([text], { type }))
  a.download = filename
  a.href = href
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 20000)
}
