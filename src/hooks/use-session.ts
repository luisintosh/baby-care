import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { clearCache } from '@/lib/data-cache'
import { readStoredSession } from '@/lib/session-store'
import { supabase } from '@/lib/supabase'

/**
 * Starts from the session saved on the phone, so the app shows before an expired
 * token is refreshed. Requests still wait for that refresh.
 */
export function useSession() {
  const [session, setSession] = useState<Session | null>(readStoredSession)

  useEffect(() => {
    localStorage.removeItem('caregiver')
    // Covers INITIAL_SESSION too, so there is no separate getSession() call.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, next) => {
      // A refresh that failed for lack of signal also reports null, but leaves
      // the session stored. Only a session that is gone means signed out.
      const current = next ?? readStoredSession()
      if (!current) clearCache()
      setSession(current)
    })
    return () => subscription.unsubscribe()
  }, [])

  return session
}
