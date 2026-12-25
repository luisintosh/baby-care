import { readStoredSession } from '@/lib/session-store'

/** Bump the version when a cached row changes shape. */
const PREFIX = 'baby-cache:v1:'

/** The last data loaded from the server, so a launch has something to show at once. */
export function readCache<T>(name: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + name) ?? 'null') as T | null
  } catch {
    return null
  }
}

export function writeCache(name: string, value: unknown) {
  // A load that finishes after sign-out must not put the data back.
  if (!readStoredSession()) return
  try {
    localStorage.setItem(PREFIX + name, JSON.stringify(value))
  } catch {
    // Storage full or blocked: the next launch just waits for the network.
  }
}

export function clearCache() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(PREFIX)) localStorage.removeItem(key)
    }
  } catch {
    // Storage blocked: nothing was saved.
  }
}
