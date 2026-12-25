import { createContext } from 'react'
import type { Session } from '@supabase/supabase-js'

export type Role = 'owner' | 'attendant'

export interface Profile {
  id: string
  full_name: string | null
  role: Role
  active: boolean
}

export interface AuthResult {
  error: string | null
  notice?: string
}

export interface AuthState {
  session: Session | null
  profile: Profile | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<AuthResult>
  signUp: (
    fullName: string,
    email: string,
    password: string,
  ) => Promise<AuthResult>
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<AuthResult>
  updatePassword: (password: string) => Promise<AuthResult>
}

export const AuthContext = createContext<AuthState | null>(null)
