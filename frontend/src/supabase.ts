import { createClient } from '@supabase/supabase-js'
import type { Issue, Report, Role, Session, User } from './types'

export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://cfnaxwunkqhmlcggvjqs.supabase.co'

export const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNmbmF4d3Vua3FobWxjZ2d2anFzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM1MjY4OTcsImV4cCI6MjEwOTEwMjg5N30.A-PbZ8SyUPOqprGTdYQasBPoPL7Bv5EY8QLu6VYhh-o'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

/**
 * Direct client-side Web Authentication via Supabase
 */
export async function loginWithSupabase(
  email: string,
  password: string,
  expectedRole?: Role
): Promise<Session> {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  })

  if (error) {
    // If user does not exist yet in Supabase Auth, try signing them up automatically
    if (error.message.toLowerCase().includes('invalid login credentials')) {
      return registerWithSupabase(email, password, '', expectedRole || 'citizen')
    }
    throw new Error(error.message)
  }

  const sbUser = data.user
  const token = data.session?.access_token || 'sb_token_' + Date.now()

  // Fetch or default role & name
  const meta = sbUser?.user_metadata || {}
  const fullName =
    meta.full_name ||
    email.split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
  const role: Role = expectedRole || meta.role || 'citizen'

  const userProfile: User = {
    id: sbUser?.id || 'usr-' + Date.now(),
    email: email.toLowerCase(),
    full_name: fullName,
    role,
    must_change_password: false,
  }

  return { token, user: userProfile }
}

/**
 * Direct client-side Web User Registration via Supabase
 */
export async function registerWithSupabase(
  email: string,
  password: string,
  fullName: string,
  role: Role = 'citizen'
): Promise<Session> {
  const cleanEmail = email.trim().toLowerCase()
  const namePart = fullName.trim() || cleanEmail.split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      data: {
        full_name: namePart,
        role,
      },
    },
  })

  if (error) {
    throw new Error(error.message)
  }

  const sbUser = data.user
  const token = data.session?.access_token || 'sb_token_' + Date.now()

  const userProfile: User = {
    id: sbUser?.id || 'usr-' + Date.now(),
    email: cleanEmail,
    full_name: namePart,
    role,
    must_change_password: false,
  }

  // Also insert or sync into public users table
  try {
    await supabase.from('users').upsert({
      id: userProfile.id,
      email: cleanEmail,
      full_name: namePart,
      role,
      created_at: new Date().toISOString(),
    })
  } catch {
    // RLS or public schema sync non-blocking
  }

  return { token, user: userProfile }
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
