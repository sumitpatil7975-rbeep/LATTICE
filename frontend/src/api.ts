export type Role = 'citizen' | 'reviewer' | 'authority' | 'ngo' | 'admin'

export type User = {
  id: string
  email: string
  full_name: string
  role: Role
  must_change_password: boolean
}

export type Session = { token: string; user: User }
export type AuthResponse = { access_token: string; token_type: string; user: User }

export type Issue = {
  id: string
  category: string
  description: string
  latitude: number
  longitude: number
  severity: string
  status: string
  report_count: number
  volunteer_assigned?: boolean
  volunteered_by_me?: boolean
  after_repair_proof?: boolean
  created_at: string
  updated_at: string
}

export type Report = {
  id: string
  category: string
  description: string
  latitude: number
  longitude: number
  severity: string
  ai_analysis?: {
    status: 'complete' | 'no_detection' | 'unavailable'
    suggested_category: string | null
    suggested_severity: string | null
    confidence: number | null
    detections: number
    note: string
  } | null
  image_url: string
  status: string
  issue_id: string | null
  reviewer_note: string | null
  created_at: string
  candidate_issues?: Issue[]
}

export type IssueDetail = Issue & {
  events: { id: number; from_status: string | null; to_status: string; note: string | null; created_at: string }[]
  repair_evidence: { id: string; kind: 'before' | 'after'; image_url: string; note: string | null; created_at: string }[]
}

export type SocietalActivity = { id: number; actor_name: string; action: string; note: string; created_at: string }
export type RepairEvidence = { id: string; kind: 'before' | 'after'; image_url: string; note: string | null; created_at: string }

export type BootstrapStatus = { available: boolean }

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

export async function request<T>(path: string, token?: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  let response: Response
  try {
    response = await fetch(path, { ...init, headers, credentials: 'same-origin' })
  } catch {
    throw new ApiError('LATTICE could not reach its server. Please try again in a moment.', 503)
  }

  if (response.status === 204) return undefined as T
  const payload: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const detail = typeof payload === 'object' && payload !== null && 'detail' in payload
      ? (payload as { detail?: unknown }).detail
      : null
    const message = Array.isArray(detail)
      ? detail.map((item) => typeof item === 'object' && item !== null && 'msg' in item ? String(item.msg) : 'Invalid request').join('. ')
      : typeof detail === 'string' ? detail : `Request failed (${response.status})`
    throw new ApiError(message, response.status)
  }
  return payload as T
}

export function prettyCategory(value: string) {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase())
}

export function prettyStatus(value: string) {
  return value.replace(/_/g, ' ')
}

export function timeAgo(value: string) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000))
  if (seconds < 60) return 'Just now'
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hr ago`
  return `${Math.floor(seconds / 86400)} days ago`
}
