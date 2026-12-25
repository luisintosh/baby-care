import { useCallback, useEffect, useMemo, useState } from 'react'
import { readCache, writeCache } from '@/lib/data-cache'
import { toDateInput } from '@/lib/format'
import { useResume } from '@/hooks/use-resume'
import { isSupabaseConfigured, supabase } from '@/lib/supabase'
import type { Caregiver, Reminder } from '@/lib/types'

const CACHE = 'reminders'

function isActive(reminder: Reminder, today = toDateInput(new Date())) {
  return !reminder.completed_at && reminder.starts_on <= today && reminder.ends_on >= today
}

export function isUpcoming(reminder: Reminder, today = toDateInput(new Date())) {
  return !reminder.completed_at && reminder.starts_on > today
}

export function useReminders() {
  const [reminders, setReminders] = useState<Reminder[]>(() => readCache<Reminder[]>(CACHE) ?? [])
  const [loading, setLoading] = useState(() => readCache(CACHE) === null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false)
      return
    }

    const { data, error: queryError } = await supabase
      .from('reminders')
      .select('*')
      .order('starts_on', { ascending: true })

    if (queryError) {
      setError(queryError.message)
      setLoading(false)
      return
    }

    const rows = (data ?? []) as Reminder[]
    setReminders(rows)
    writeCache(CACHE, rows)
    setError(null)
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
    if (!isSupabaseConfigured) return

    const channel = supabase
      .channel('reminders-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reminders' }, () => {
        void load()
      })
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [load])

  useResume(() => void load())

  const active = useMemo(() => reminders.filter((reminder) => isActive(reminder)), [reminders])

  async function createReminder(input: { title: string; startsOn: string; endsOn: string }) {
    const { error: insertError } = await supabase.from('reminders').insert({
      title: input.title,
      starts_on: input.startsOn,
      ends_on: input.endsOn,
    })
    if (insertError) throw insertError
    await load()
  }

  async function completeReminder(id: number, caregiver: Caregiver) {
    const { error: updateError } = await supabase
      .from('reminders')
      .update({
        completed_at: new Date().toISOString(),
        completed_by: caregiver,
      })
      .eq('id', id)
    if (updateError) throw updateError
    await load()
  }

  /** Puts a deleted reminder back (undo). */
  async function restoreReminder(reminder: Reminder) {
    const { error: insertError } = await supabase.from('reminders').insert({
      title: reminder.title,
      starts_on: reminder.starts_on,
      ends_on: reminder.ends_on,
      completed_at: reminder.completed_at,
      completed_by: reminder.completed_by,
    })
    if (insertError) throw insertError
    await load()
  }

  async function deleteReminder(id: number) {
    const { error: deleteError } = await supabase.from('reminders').delete().eq('id', id)
    if (deleteError) throw deleteError
    await load()
  }

  return {
    reminders,
    active,
    loading,
    error,
    createReminder,
    completeReminder,
    deleteReminder,
    restoreReminder,
  }
}
