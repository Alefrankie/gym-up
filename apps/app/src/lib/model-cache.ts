/**
 * Speech model files kept on the device (IndexedDB): downloaded once, read from here on every later use and with
 * no connection. The database keeps the name it had when only the dictation benchmark used it, so the copies
 * already on people's phones stay valid.
 */
const MODEL_CACHE_DB = 'gymup-voice-benchmark';
const MODEL_CACHE_VERSION = 1;

export type ModelCacheRecord = { key: string; blob: Blob; bytes: number };

function openModelCache(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(MODEL_CACHE_DB, MODEL_CACHE_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains('assets')) {
        request.result.createObjectStore('assets', { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('No se pudo abrir la caché local.'));
  });
}

export async function readModelCache(key: string): Promise<ModelCacheRecord | undefined> {
  const db = await openModelCache();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction('assets', 'readonly').objectStore('assets').get(key);
      request.onsuccess = () => resolve(request.result as ModelCacheRecord | undefined);
      request.onerror = () => reject(request.error ?? new Error('No se pudo leer la caché local.'));
    });
  } finally {
    db.close();
  }
}

export async function writeModelCache(record: ModelCacheRecord): Promise<void> {
  const db = await openModelCache();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction('assets', 'readwrite');
      transaction.objectStore('assets').put(record);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error('No se pudo guardar el modelo en el dispositivo.'));
      transaction.onabort = () => reject(transaction.error ?? new Error('No se pudo guardar el modelo en el dispositivo.'));
    });
  } finally {
    db.close();
  }
}

export async function removeModelCache(key: string): Promise<void> {
  const db = await openModelCache();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction('assets', 'readwrite');
      transaction.objectStore('assets').delete(key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error('No se pudo liberar espacio del modelo.'));
      transaction.onabort = () => reject(transaction.error ?? new Error('No se pudo liberar espacio del modelo.'));
    });
  } finally { db.close(); }
}
