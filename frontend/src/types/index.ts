export type Role = 'citizen' | 'reviewer' | 'authority' | 'ngo' | 'admin'

export type Page =
  | 'landing'
  | 'overview'
  | 'report'
  | 'my-reports'
  | 'review'
  | 'authority-desk'
  | 'volunteer'
  | 'users'
  | 'password'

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
  events: {
    id: number
    from_status: string | null
    to_status: string
    note: string | null
    created_at: string
  }[]
  repair_evidence: {
    id: string
    kind: 'before' | 'after'
    image_url: string
    note: string | null
    created_at: string
  }[]
}

export type SocietalActivity = {
  id: number
  actor_name: string
  action: string
  note: string
  created_at: string
}

export type RepairEvidence = {
  id: string
  kind: 'before' | 'after'
  image_url: string
  note: string | null
  created_at: string
}

export type BootstrapStatus = { available: boolean }

export const categories = [
  'pothole',
  'longitudinal_crack',
  'transverse_crack',
  'alligator_crack',
  'broken_pavement',
  'road_edge',
  'open_manhole',
  'waterlogging',
  'other',
] as const

export const allowedStatusChanges: Record<string, string[]> = {
  open: ['under_review', 'in_progress', 'resolved'],
  under_review: ['open', 'in_progress', 'resolved'],
  in_progress: ['under_review', 'resolved'],
  resolved: ['open'],
}
