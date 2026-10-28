export type User = {
  id: string
  email: string
  full_name: string
  role: 'citizen' | 'reviewer' | 'authority' | 'admin' | string
}

export type Issue = {
  id: string
  category: string
  description: string
  latitude: number
  longitude: number
  severity: string
  status: string
  report_count: number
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
  image_url: string
  status: string
  issue_id: string | null
  reviewer_note: string | null
  created_at: string
  candidate_issues?: Issue[]
}

export type IssueDetail = Issue & {
  events: { id: number; from_status: string | null; to_status: string; note: string | null; created_at: string }[]
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()
const demoIssueOne: Issue = {
  id: 'issue-demo-101', category: 'pothole', description: 'Large pothole beside the bus stop, difficult for cyclists to avoid.',
  latitude: 13.1284, longitude: 77.5814, severity: 'high', status: 'open', report_count: 3,
  created_at: minutesAgo(95), updated_at: minutesAgo(42),
}
const demoIssueTwo: Issue = {
  id: 'issue-demo-102', category: 'longitudinal_crack', description: 'A long crack is spreading along the left edge of the service road.',
  latitude: 13.1162, longitude: 77.5942, severity: 'moderate', status: 'in_progress', report_count: 2,
  created_at: minutesAgo(260), updated_at: minutesAgo(55),
}
const demoIssueThree: Issue = {
  id: 'issue-demo-103', category: 'alligator_crack', description: 'Broken road surface near the school entrance after recent rain.',
  latitude: 13.1393, longitude: 77.5708, severity: 'moderate', status: 'under_review', report_count: 1,
  created_at: minutesAgo(420), updated_at: minutesAgo(110),
}
let demoIssues: Issue[] = [demoIssueOne, demoIssueTwo, demoIssueThree]
let demoReports: Report[] = [
  {
    id: 'report-demo-201', category: 'pothole', description: 'Deep pothole at the bus stop; two-wheelers are swerving into traffic.',
    latitude: 13.1282, longitude: 77.5812, severity: 'high', image_url: '', status: 'pending_review',
    issue_id: null, reviewer_note: null, created_at: minutesAgo(28), candidate_issues: [demoIssueOne],
  },
  {
    id: 'report-demo-202', category: 'longitudinal_crack', description: 'Crack running along the left lane, getting wider near the junction.',
    latitude: 13.1164, longitude: 77.5945, severity: 'moderate', image_url: '', status: 'verified',
    issue_id: demoIssueTwo.id, reviewer_note: 'Verified and grouped with the ongoing repair.', created_at: minutesAgo(180),
  },
]
const demoReportOwners = new Map<string, string>([['report-demo-201', 'citizen'], ['report-demo-202', 'citizen']])
let demoIssueEvents: Record<string, IssueDetail['events']> = {
  [demoIssueOne.id]: [{ id: 1, from_status: null, to_status: 'open', note: 'Community report verified', created_at: demoIssueOne.created_at }],
  [demoIssueTwo.id]: [
    { id: 2, from_status: null, to_status: 'open', note: 'Community report verified', created_at: demoIssueTwo.created_at },
    { id: 3, from_status: 'open', to_status: 'in_progress', note: 'Repair team assigned', created_at: demoIssueTwo.updated_at },
  ],
  [demoIssueThree.id]: [{ id: 4, from_status: null, to_status: 'open', note: 'Community report verified', created_at: demoIssueThree.created_at }],
}

function copy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function readPayload(body: BodyInit | null | undefined): Record<string, unknown> {
  if (body instanceof FormData) {
    const values: Record<string, unknown> = {}
    body.forEach((value, key) => { values[key] = value })
    return values
  }
  if (typeof body === 'string') {
    try { return JSON.parse(body) as Record<string, unknown> } catch { return {} }
  }
  return {}
}

function issueDetail(issue: Issue): IssueDetail {
  return { ...issue, events: copy(demoIssueEvents[issue.id] ?? []) }
}

async function demoRequest<T>(path: string, token?: string, init: RequestInit = {}): Promise<T> {
  const pathname = path.split('?')[0]
  const method = (init.method ?? 'GET').toUpperCase()
  const role = token?.startsWith('demo:') ? token.slice('demo:'.length) : 'citizen'
  const payload = readPayload(init.body)

  if (method === 'GET' && pathname === '/api/v1/issues') {
    return copy(demoIssues.filter((issue) => issue.status !== 'resolved')) as T
  }
  if (method === 'GET' && pathname === '/api/v1/reports/mine') {
    return copy(demoReports.filter((report) => demoReportOwners.get(report.id) === role)) as T
  }
  if (method === 'GET' && pathname === '/api/v1/reports/pending') {
    if (!['reviewer', 'admin'].includes(role)) throw new ApiError('This demo workspace cannot review reports.', 403)
    return copy(demoReports.filter((report) => report.status === 'pending_review')) as T
  }
  if (method === 'POST' && pathname === '/api/v1/reports') {
    const report: Report = {
      id: `report-${crypto.randomUUID()}`,
      category: String(payload.category ?? 'other'),
      description: String(payload.description ?? '').trim(),
      latitude: Number(payload.latitude ?? 0),
      longitude: Number(payload.longitude ?? 0),
      severity: String(payload.severity ?? 'unspecified'),
      image_url: '',
      status: 'pending_review',
      issue_id: null,
      reviewer_note: null,
      created_at: new Date().toISOString(),
      candidate_issues: demoIssues.filter((issue) => issue.category === payload.category).slice(0, 3),
    }
    demoReports = [report, ...demoReports]
    demoReportOwners.set(report.id, role)
    return copy(report) as T
  }

  const reviewMatch = pathname.match(/^\/api\/v1\/reports\/([^/]+)\/review$/)
  if (method === 'POST' && reviewMatch) {
    if (!['reviewer', 'admin'].includes(role)) throw new ApiError('This demo workspace cannot review reports.', 403)
    const report = demoReports.find((row) => row.id === reviewMatch[1])
    if (!report) throw new ApiError('Report not found.', 404)
    const decision = String(payload.decision ?? '')
    const note = typeof payload.note === 'string' ? payload.note : null
    if (decision === 'reject') {
      demoReports = demoReports.map((row) => row.id === report.id ? { ...row, status: 'rejected', reviewer_note: note } : row)
    } else if (decision === 'verify') {
      let issue = typeof payload.duplicate_of_issue_id === 'string' ? demoIssues.find((row) => row.id === payload.duplicate_of_issue_id) : undefined
      if (issue) {
        issue = { ...issue, report_count: issue.report_count + 1, updated_at: new Date().toISOString() }
        demoIssues = demoIssues.map((row) => row.id === issue?.id ? issue as Issue : row)
      } else {
        const createdAt = new Date().toISOString()
        issue = {
          id: `issue-${crypto.randomUUID()}`, category: report.category, description: report.description,
          latitude: report.latitude, longitude: report.longitude, severity: report.severity, status: 'open',
          report_count: 1, created_at: createdAt, updated_at: createdAt,
        }
        demoIssues = [issue, ...demoIssues]
        demoIssueEvents = { ...demoIssueEvents, [issue.id]: [{ id: Date.now(), from_status: null, to_status: 'open', note: 'Report verified in demo review', created_at: createdAt }] }
      }
      demoReports = demoReports.map((row) => row.id === report.id ? { ...row, status: 'verified', issue_id: issue?.id ?? null, reviewer_note: note } : row)
    } else throw new ApiError('Choose verify or reject.', 422)
    return copy(demoReports.find((row) => row.id === report.id)) as T
  }

  const statusMatch = pathname.match(/^\/api\/v1\/issues\/([^/]+)\/status$/)
  if (method === 'PATCH' && statusMatch) {
    if (!['authority', 'admin'].includes(role)) throw new ApiError('This demo workspace cannot update issue status.', 403)
    const issue = demoIssues.find((row) => row.id === statusMatch[1])
    if (!issue) throw new ApiError('Issue not found.', 404)
    const nextStatus = String(payload.status ?? '')
    const updatedAt = new Date().toISOString()
    const updated = { ...issue, status: nextStatus, updated_at: updatedAt }
    demoIssues = demoIssues.map((row) => row.id === issue.id ? updated : row)
    demoIssueEvents = {
      ...demoIssueEvents,
      [issue.id]: [...(demoIssueEvents[issue.id] ?? []), { id: Date.now(), from_status: issue.status, to_status: nextStatus, note: typeof payload.note === 'string' ? payload.note : null, created_at: updatedAt }],
    }
    return copy(issueDetail(updated)) as T
  }

  const issueMatch = pathname.match(/^\/api\/v1\/issues\/([^/]+)$/)
  if (method === 'GET' && issueMatch) {
    const issue = demoIssues.find((row) => row.id === issueMatch[1])
    if (!issue) throw new ApiError('Issue not found.', 404)
    return copy(issueDetail(issue)) as T
  }
  throw new ApiError('This action is not part of the current demo.', 404)
}

export async function request<T>(path: string, token?: string, init: RequestInit = {}): Promise<T> {
  return demoRequest<T>(path, token, init)
}

export function prettyCategory(value: string) {
  return value.replaceAll('_', ' ').replace(/\b\w/g, (char) => char.toUpperCase())
}

export function prettyStatus(value: string) {
  return value.replaceAll('_', ' ')
}

export function timeAgo(value: string) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000))
  if (seconds < 60) return 'Just now'
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hr ago`
  return `${Math.floor(seconds / 86400)} days ago`
}
