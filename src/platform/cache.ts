export interface AudioCache {
  match: (url: string) => Promise<Response | undefined>
  put: (url: string, response: Response) => Promise<void>
  delete: (url: string) => Promise<boolean>
}

export const DEFAULT_AUDIO_CACHE = 'ket2-audio-v1'

export function createCacheStorageAudioCache(cacheName = DEFAULT_AUDIO_CACHE): AudioCache {
  const open = () => {
    if (typeof caches === 'undefined') throw new Error('Cache Storage is not available')
    return caches.open(cacheName)
  }
  return {
    async match(url) {
      const cache = await open()
      return cache.match(url)
    },
    async put(url, response) {
      const cache = await open()
      await cache.put(url, response.clone())
    },
    async delete(url) {
      const cache = await open()
      return cache.delete(url)
    },
  }
}
