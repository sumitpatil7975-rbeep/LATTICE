import { createClient, type Session as SupabaseSession } from '@supabase/supabase-js'
import type { Issue, Report, Role, Session, User } from './types'

export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://cfnaxwunkqhmlcggvjqs.supabase.co'

export const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNmbmF4d3Vua3FobWxjZ2d2anFzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM1MjY4OTcsImV4cCI6MjEwOTEwMjg5N30.A-PbZ8SyUPOqprGTdYQasBPoPL7Bv5EY8QLu6VYhh-o'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

export function sessionFromSupabase(session: SupabaseSession): Session {
  const user = session.user
  const validRoles: Role[] = ['citizen', 'reviewer', 'authority', 'ngo', 'admin']
  const appRole = user.app_metadata?.role
  const role: Role = validRoles.includes(appRole) ? appRole : 'citizen'
  const email = user.email || ''
  const fullName = user.user_metadata?.full_name || email.split('@')[0] || 'LATTICE user'
  const profile: User = {
    id: user.id,
    email,
    full_name: fullName,
    role,
    must_change_password: false,
  }
  return { token: session.access_token, user: profile }
}

/**
 * Direct client-side Web Authentication via Supabase
 */
export async function loginWithSupabase(
  email: string,
  password: string
): Promise<Session> {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  })

  if (error) {
    throw new Error(error.message)
  }

  const token = data.session?.access_token
  if (!token) throw new Error('Supabase did not return a sign-in session. Please try again.')
  return sessionFromSupabase(data.session)
}

/**
 * Direct client-side Web User Registration via Supabase
 */
export async function registerWithSupabase(
  email: string,
  password: string,
  fullName: string
): Promise<Session> {
  const cleanEmail = email.trim().toLowerCase()
  const namePart = fullName.trim() || cleanEmail.split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      emailRedirectTo: window.location.origin,
      data: {
        full_name: namePart,
      },
    },
  })

  if (error) {
    throw new Error(error.message)
  }

  const token = data.session?.access_token
  if (!token) {
    throw new Error('Check your email for a confirmation link, then sign in to LATTICE.')
  }

  return sessionFromSupabase(data.session!)
}

/**
 * Fetch public road damage issues directly from Supabase Database
 */
export async function fetchIssuesFromSupabase(): Promise<Issue[]> {
  try {
    const { data, error } = await supabase
      .from('issues')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100)

    if (error || !data || data.length === 0) {
      return []
    }
    return data as Issue[]
  } catch {
    return []
  }
}

/**
 * Fetch reports submitted by the active user from Supabase
 */
export async function fetchMyReportsFromSupabase(_userEmail: string): Promise<Report[]> {
  try {
    const { data, error } = await supabase
      .from('reports')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50)

    if (error || !data) return []
    return data as Report[]
  } catch {
    return []
  }
}

/** Reports visible to authenticated administrators under the reports RLS policy. */
export async function fetchAllReportsFromSupabase(): Promise<Report[]> {
  try {
    const { data, error } = await supabase
      .from('reports')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500)

    if (error || !data) return []
    return data as Report[]
  } catch {
    return []
  }
}
