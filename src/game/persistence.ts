const DB_NAME = 'star-abyss'
const STORE_NAME = 'campaigns'
const ACTIVE_ID = 'active-campaign'
const SCHEMA_VERSION = 1

export type PersistedCampaign = {
  schemaVersion: number
  savedAt: string
  payload: unknown
}

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, SCHEMA_VERSION)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function loadCampaign<T>(ownerId = 'legacy'): Promise<T | null> {
  const database = await openDatabase()
  return new Promise<T | null>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readonly')
    const request = transaction.objectStore(STORE_NAME).get(campaignKey(ownerId))
    request.onsuccess = () => {
      const record = request.result as PersistedCampaign | undefined
      database.close()
      if (!record || record.schemaVersion !== SCHEMA_VERSION) return resolve(null)
      resolve(record.payload as T)
    }
    request.onerror = () => { database.close(); reject(request.error) }
  })
}

export async function saveCampaign(payload: unknown, ownerId = 'legacy') {
  const database = await openDatabase()
  return new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite')
    transaction.objectStore(STORE_NAME).put({ schemaVersion: SCHEMA_VERSION, savedAt: new Date().toISOString(), payload } satisfies PersistedCampaign, campaignKey(ownerId))
    transaction.oncomplete = () => { database.close(); resolve() }
    transaction.onerror = () => { database.close(); reject(transaction.error) }
    transaction.onabort = () => { database.close(); reject(transaction.error) }
  })
}

export async function clearCampaign(ownerId = 'legacy') {
  const database = await openDatabase()
  return new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite')
    transaction.objectStore(STORE_NAME).delete(campaignKey(ownerId))
    transaction.oncomplete = () => { database.close(); resolve() }
    transaction.onerror = () => { database.close(); reject(transaction.error) }
  })
}

function campaignKey(ownerId: string) {
  const normalized = ownerId.trim().slice(0, 180)
  return normalized ? `${ACTIVE_ID}:${normalized}` : ACTIVE_ID
}
