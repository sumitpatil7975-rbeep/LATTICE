import { useEffect, useMemo, useState } from 'react'
import { ApiError, request } from './api'
import type { Issue, Page, Report, Role, Session } from './types'
import { Sidebar } from './components/Sidebar'
import { Topbar } from './components/Topbar'
import { ProtectedRoute, pagePermissions } from './components/ProtectedRoute'
import { LandingPage } from './pages/LandingPage'
import { AuthScreen } from './pages/AuthScreen'
import { OverviewPage } from './pages/OverviewPage'
import { ReportPage } from './pages/ReportPage'
import { MyReportsPage } from './pages/MyReportsPage'
import { ReviewPage } from './pages/ReviewPage'
import { AuthorityDeskPage } from './pages/AuthorityDeskPage'
import { VolunteerDeskPage } from './pages/VolunteerDeskPage'
import { AdminUsersPage } from './pages/AdminUsersPage'
import { PasswordChangePage } from './pages/PasswordChangePage'

const pageTitles: Record<Page, string> = {
  overview: 'Overview',
  report: 'Report a Hazard',
  'my-reports': 'My Reports',
  review: 'Review Queue',
  'authority-desk': 'Authority Desk',
  volunteer: 'Community Response',
  users: 'User Management',
  password: 'Change Password',
}

export default function App() {
  const [session, setSession] = useState<Session | null>(() => {
    try {
      const saved = sessionStorage.getItem('lattice-session')
      return saved ? (JSON.parse(saved) as Session) : null
    } catch {
      return null
    }
  })

  const [page, setPage] = useState<Page>('overview')
  const [issues, setIssues] = useState<Issue[]>([])
  const [authorityIssues, setAuthorityIssues] = useState<Issue[]>([])
  const [volunteerIssues, setVolunteerIssues] = useState<Issue[]>([])
  const [reports, setReports] = useState<Report[]>([])
  const [pending, setPending] = useState<Report[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [authModal, setAuthModal] = useState<{
    open: boolean
    role: Role
    mode: 'login' | 'register'
  }>({ open: false, role: 'citizen', mode: 'login' })

  const [showPublicSite, setShowPublicSite] = useState(false)

  // Load public issues for both landing page and workspace
  useEffect(() => {
    void request<Issue[]>('/api/v1/issues?limit=100')
      .then((data) => setIssues(data))
      .catch(() => {})
  }, [])

  const loadDashboard = async (active: Session) => {
    setError('')
    try {
      const managesIssues = active.user.role === 'admin' || active.user.role === 'authority'
      const supportsCommunity = active.user.role === 'ngo' || active.user.role === 'admin'
      const canReview = active.user.role === 'admin' || active.user.role === 'reviewer'

      const [issueRows, reportRows, authorityRows, volunteerRows] = await Promise.all([
        request<Issue[]>('/api/v1/issues?limit=100'),
        request<Report[]>('/api/v1/reports/mine', active.token),
        managesIssues ? request<Issue[]>('/api/v1/issues/authority', active.token) : Promise.resolve([]),
        supportsCommunity ? request<Issue[]>('/api/v1/issues/volunteer', active.token) : Promise.resolve([]),
      ])

      setIssues(issueRows)
      setAuthorityIssues(authorityRows)
      setVolunteerIssues(volunteerRows)
      setReports(reportRows)

      if (canReview) {
        setPending(await request<Report[]>('/api/v1/reports/pending', active.token))
      } else {
        setPending([])
      }
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) {
        logout()
      } else {
        setError(cause instanceof Error ? cause.message : 'Could not load your dashboard')
      }
    }
  }

  useEffect(() => {
    if (session) {
      void loadDashboard(session)
    }
  }, [session?.token])

  const openCount = useMemo(() => issues.length, [issues])
  const resolvedCount = useMemo(
    () => reports.filter((report) => report.status === 'verified').length,
    [reports]
  )

  const logout = () => {
    sessionStorage.removeItem('lattice-session')
    setSession(null)
    setIssues([])
    setAuthorityIssues([])
    setVolunteerIssues([])
    setReports([])
    setPending([])
    setPage('overview')
    setAuthModal({ open: false, role: 'citizen', mode: 'login' })
    setShowPublicSite(false)
  }

  const authenticate = (active: Session) => {
    sessionStorage.setItem('lattice-session', JSON.stringify(active))
    setSession(active)
    setError('')
    setAuthModal({ open: false, role: 'citizen', mode: 'login' })
    setShowPublicSite(false)
  }

  // Not logged in: Show Public Website Landing Page by default
  if (!session) {
    if (authModal.open) {
      return (
        <AuthScreen
          onAuthenticated={authenticate}
          onBackToLanding={() => setAuthModal({ open: false, role: 'citizen', mode: 'login' })}
          initialRole={authModal.role}
          initialMode={authModal.mode}
        />
      )
    }
    return (
      <LandingPage
        issues={issues}
        onOpenAuth={(selectedRole = 'citizen', selectedMode = 'login') =>
          setAuthModal({ open: true, role: selectedRole, mode: selectedMode })
        }
      />
    )
  }

  // Mandatory temporary password change
  if (session.user.must_change_password) {
    return (
      <PasswordChangePage
        session={session}
        required
        onChanged={(active) => {
          authenticate(active)
          setPage('overview')
        }}
        onSignOut={logout}
      />
    )
  }

  if (page === 'password') {
    return (
      <PasswordChangePage
        session={session}
        onChanged={(active) => {
          authenticate(active)
          setPage('overview')
        }}
        onCancel={() => setPage('overview')}
      />
    )
  }

  // Logged-in user previewing public landing page
  if (showPublicSite) {
    return (
      <>
        <div
          style={{
            position: 'sticky',
            top: 0,
            zIndex: 1100,
            background: '#193f2f',
            color: '#e2ede7',
            padding: '10px 24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '13px',
            borderBottom: '1px solid #143527',
          }}
        >
          <span>
            👤 Signed in as <strong>{session.user.full_name}</strong> ({session.user.role})
          </span>
          <button
            type="button"
            className="primary-button"
            style={{
              background: '#ffffff',
              color: '#1e4938',
              padding: '6px 14px',
              fontSize: '12px',
              fontWeight: 700,
            }}
            onClick={() => setShowPublicSite(false)}
          >
            ← Return to Workspace Dashboard
          </button>
        </div>
        <LandingPage
          issues={issues}
          onOpenAuth={() => setShowPublicSite(false)}
        />
      </>
    )
  }

  const onReviewed = async (message: string) => {
    setNotice(message)
    if (session) await loadDashboard(session)
  }

  return (
    <div className="app-shell">
      <Sidebar
        session={session}
        page={page}
        onPageChange={(next) => {
          setPage(next)
          setError('')
          setNotice('')
        }}
        onSignOut={logout}
        onViewLanding={() => setShowPublicSite(true)}
        reportCount={reports.length}
        pendingCount={pending.length}
        authorityCount={authorityIssues.length}
        volunteerCount={volunteerIssues.length}
      />
      <main className="main-area">
        <Topbar page={page} pageTitle={pageTitles[page]} session={session} />
        <div className="content-wrap">
          {error && (
            <div className="alert error-alert" role="alert">
              <span>{error}</span>
              <button onClick={() => setError('')}>Dismiss</button>
            </div>
          )}
          {notice && (
            <div className="alert success-alert" role="status">
              <span>{notice}</span>
              <button onClick={() => setNotice('')}>Dismiss</button>
            </div>
          )}

          <ProtectedRoute
            currentRole={session.user.role}
            allowedRoles={pagePermissions[page]}
            onNavigateHome={() => setPage('overview')}
          >
            {page === 'overview' && (
              <OverviewPage
                user={session.user}
                issues={issues}
                reports={reports}
                openCount={openCount}
                resolvedCount={resolvedCount}
                canReport={session.user.role === 'citizen' || session.user.role === 'admin'}
                onReport={() => setPage('report')}
                onBrowse={() =>
                  setPage(
                    session.user.role === 'ngo'
                      ? 'volunteer'
                      : session.user.role === 'authority' || session.user.role === 'admin'
                      ? 'authority-desk'
                      : session.user.role === 'reviewer'
                      ? 'review'
                      : 'my-reports'
                  )
                }
              />
            )}
            {page === 'report' && (
              <ReportPage
                token={session.token}
                onCreated={async () => {
                  await loadDashboard(session)
                  setPage('my-reports')
                  setNotice('Your report has been saved and sent to the review queue.')
                }}
              />
            )}
            {page === 'my-reports' && (
              <MyReportsPage reports={reports} issues={issues} token={session.token} />
            )}
            {page === 'review' && (
              <ReviewPage reports={pending} token={session.token} onReviewed={onReviewed} />
            )}
            {page === 'authority-desk' && (
              <AuthorityDeskPage
                issues={authorityIssues}
                token={session.token}
                onChanged={() => {
                  if (session) void loadDashboard(session)
                }}
              />
            )}
            {page === 'volunteer' && (
              <VolunteerDeskPage
                issues={volunteerIssues}
                token={session.token}
                onChanged={() => {
                  if (session) void loadDashboard(session)
                }}
              />
            )}
            {page === 'users' && <AdminUsersPage token={session.token} />}
          </ProtectedRoute>
        </div>
      </main>
    </div>
  )
}
