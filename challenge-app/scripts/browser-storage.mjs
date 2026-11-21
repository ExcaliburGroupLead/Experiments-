// Test-only IndexedDB inspection/fixture hooks. UI writes remain app-controlled.
export async function snapshot(page) {
  return page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => { const r = indexedDB.open('challenge-tracker', 1); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error) })
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction('snapshots', 'readonly'), store = tx.objectStore('snapshots')
        const meta = store.get('meta'), photos = store.get('photos')
        tx.oncomplete = () => resolve({ state: meta.result?.state ?? null, photos: photos.result ?? {} })
        tx.onabort = () => reject(tx.error)
      })
    } finally { db.close() }
  })
}
export async function fixture(page, value) {
  await page.evaluate(async (value) => {
    const db = await new Promise((resolve, reject) => { const r = indexedDB.open('challenge-tracker', 1); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error) })
    try {
      await new Promise((resolve, reject) => {
        const tx = db.transaction('snapshots', 'readwrite'), store = tx.objectStore('snapshots'), r = store.get('meta')
        r.onsuccess = () => { store.put({ revision: (r.result?.revision ?? 0) + 1, state: value.state }, 'meta'); store.put(value.photos, 'photos') }
        tx.oncomplete = resolve; tx.onabort = () => reject(tx.error)
      })
    } finally { db.close() }
  }, value)
}
export async function settled(page) {
  await page.getByRole('navigation', { name: 'Main navigation' }).waitFor()
  await page.getByTestId('storage-error').waitFor({ state: 'detached' })
}
