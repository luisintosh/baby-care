import type { Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

/**
 * The session saved on this phone, read without waiting on the network, even
 * when its access token has expired. Supabase deletes it on sign-out or when the
 * refresh token is rejected, but keeps it when a refresh fails for lack of signal.
 */
export function readStoredSession(): Session | null {
  try {
    // Same key supabase-js derives from the project URL.
    const { storageKey } = supabase.auth as unknown as { storageKey: string }
    const session = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as Session | null
    return session?.refresh_token && session.user ? session : null
  } catch {
    return null
  }
}
