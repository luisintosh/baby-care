import { useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'

/**
 * Runs `callback` when the app comes back to the screen, the network returns, or
 * the login is renewed (loads made while it was expired will have failed).
 */
export function useResume(callback: () => void) {
  const saved = useRef(callback)
  useEffect(() => {
    saved.current = callback
  })

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') saved.current()
    }
    const onOnline = () => saved.current()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      // Deferred: Supabase advises against calling it from inside this callback.
      if (event === 'TOKEN_REFRESHED') window.setTimeout(() => saved.current(), 0)
    })
    return () => {
      subscription.unsubscribe()
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
    }
  }, [])
}
