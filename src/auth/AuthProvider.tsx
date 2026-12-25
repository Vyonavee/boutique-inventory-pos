import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { AuthContext } from './context'
import type { AuthState, Profile } from './context'

interface LoadedProfile {
  userId: string
  profile: Profile | null
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  const [loaded, setLoaded] = useState<LoadedProfile | null>(null)

  // Keep the session in step with Supabase (sign in, sign out, refresh)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setReady(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id

  // Load the signed-in user's profile (name and role)
  useEffect(() => {
    if (!userId) return
    let cancelled = false
    supabase
      .from('profiles')
      .select('id, full_name, role, active')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled) {
          setLoaded({ userId, profile: (data as Profile | null) ?? null })
        }
      })
    return () => {
      cancelled = true
    }
  }, [userId])

  const profile = loaded && loaded.userId === userId ? loaded.profile : null
  const loading = !ready || (userId !== undefined && loaded?.userId !== userId)

  const value: AuthState = {
    session,
    profile,
    loading,
    async signIn(email, password) {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      return { error: error?.message ?? null }
    },
    async signUp(fullName, email, password) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName } },
      })
      if (error) return { error: error.message }
      if (!data.session) {
        return {
          error: null,
          notice: 'Account created. Check your email to confirm it, then sign in.',
        }
      }
      return { error: null }
    },
    async signOut() {
      await supabase.auth.signOut()
    },
    async resetPassword(email) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      })
      return { error: error?.message ?? null }
    },
    async updatePassword(password) {
      const { error } = await supabase.auth.updateUser({ password })
      return { error: error?.message ?? null }
    },
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
