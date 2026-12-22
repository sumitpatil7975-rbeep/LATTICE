import { useEffect, useMemo, useState } from 'react'
import { request } from './api'
import type { Issue, Page, Report, Role, Session } from './types'
import { fetchAllReportsFromSupabase, sessionFromSupabase, supabase } from './supabase'
import { Sidebar } from './components/Sidebar'
import { Topbar } from './components/Topbar'
import { ProtectedRoute, pagePermissions } from './components/ProtectedRoute'
import { LandingPage } from './pages/LandingPage'
import { OverviewPage } from './pages/OverviewPage'
import { ReportPage } from './pages/ReportPage'
import { MyReportsPage } from './pages/MyReportsPage'
import { ReviewPage } from './pages/ReviewPage'
import { AuthorityDeskPage } from './pages/AuthorityDeskPage'
import { VolunteerDeskPage } from './pages/VolunteerDeskPage'
import { AdminUsersPage } from './pages/AdminUsersPage'
import { AuthScreen } from './pages/AuthScreen'

const pageTitles: Record<Page, string> = {
  landing: 'Public Website',
  overview: 'Overview',
  report: 'Report a Hazard',
  'my-reports': 'My Reports',
  review: 'Review Queue',
  'authority-desk': 'Authority Desk',
  volunteer: 'Community Response',
  users: 'User Management',
}

export default function App() {
  const [page, setPage] = useState<Page>('overview')
  const [session, setSession] = useState<Session | null>(null)
  const [issues, setIssues] = useState<Issue[]>([])
  const [authorityIssues, setAuthorityIssues] = useState<Issue[]>([])
  const [volunteerIssues, setVolunteerIssues] = useState<Issue[]>([])
  const [reports, setReports] = useState<Report[]>([])
  const [adminReports, setAdminReports] = useState<Report[]>([])
  const [pending, setPending] = useState<Report[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let mounted = true
    void supabase.auth.getSession().then(({ data }) => {
      if (mounted && data.session) setSession(sessionFromSupabase(data.session))
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, authSession) => {
      if (!mounted) return
      setSession(authSession ? sessionFromSupabase(authSession) : null)
    })
    return () => {
      mounted = false
      listener.subscription.unsubscribe()
    }
  }, [])

  const loadData = async (activeRole: Role) => {
    try {
      const managesIssues = activeRole === 'admin' || activeRole === 'authority'
      const supportsCommunity = activeRole === 'ngo' || activeRole === 'admin'
      const canReview = activeRole === 'admin' || activeRole === 'reviewer'

      const [issueRows, reportRows, authorityRows, volunteerRows, allReportRows] = await Promise.all([
        request<Issue[]>('/api/v1/issues?limit=100'),
        request<Report[]>('/api/v1/reports/mine', session?.token),
        managesIssues
          ? request<Issue[]>('/api/v1/issues/authority', session?.token)
          : Promise.resolve([]),
        supportsCommunity
          ? request<Issue[]>('/api/v1/issues/volunteer', session?.token)
          : Promise.resolve([]),
        activeRole === 'admin' ? fetchAllReportsFromSupabase() : Promise.resolve([]),
      ])

      setIssues(issueRows)
      setAuthorityIssues(authorityRows)
      setVolunteerIssues(volunteerRows)
      setReports(reportRows)
      setAdminReports(allReportRows)

      if (canReview) {
        setPending(await request<Report[]>('/api/v1/reports/pending', session?.token))
      } else {
        setPending([])
      }
    } catch (err) {
      console.warn('Dashboard load notice:', err)
    }
  }

  useEffect(() => {
    if (session) void loadData(session.user.role)
  }, [session?.token])

  const openCount = useMemo(() => issues.length, [issues])
  const resolvedCount = useMemo(
    () => reports.filter((report) => report.status === 'verified').length,
    [reports]
  )

  const handleNavigate = (targetPage: Page) => {
    setPage(targetPage)
    setError('')
    setNotice('')
  }

  const logout = async () => {
    await supabase.auth.signOut()
    setSession(null)
    setIssues([])
    setAuthorityIssues([])
    setVolunteerIssues([])
    setReports([])
    setAdminReports([])
    setPending([])
    setPage('overview')
  }

  if (!session) {
    return <AuthScreen onAuthenticated={setSession} />
  }

  // 1. If on Landing Page: Show Public Civic Website
  if (page === 'landing') {
    return <LandingPage issues={issues} onNavigate={handleNavigate} />
  }

  // 2. Direct Workspace Access (No Login Required)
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
        onViewLanding={() => setPage('landing')}
        reportCount={reports.length}
        pendingCount={pending.length}
        authorityCount={authorityIssues.length}
        volunteerCount={volunteerIssues.length}
      />
      <main className="main-area">
        <Topbar
          page={page}
          pageTitle={pageTitles[page]}
          session={session}
          onSignOut={() => void logout()}
        />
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
                adminReports={adminReports}
                openCount={openCount}
                resolvedCount={resolvedCount}
                canReport={true}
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
                  await loadData(session.user.role)
                  setPage('my-reports')
                  setNotice('Your road hazard report has been saved and sent to the review queue.')
                }}
              />
            )}
            {page === 'my-reports' && (
              <MyReportsPage reports={reports} issues={issues} token={session.token} />
            )}
            {page === 'review' && (
              <ReviewPage
                reports={pending}
                token={session.token}
                onReviewed={async (msg) => {
                  setNotice(msg)
                  await loadData(session.user.role)
                }}
              />
            )}
            {page === 'authority-desk' && (
              <AuthorityDeskPage
                issues={authorityIssues}
                token={session.token}
                onChanged={() => void loadData(session.user.role)}
              />
            )}
            {page === 'volunteer' && (
              <VolunteerDeskPage
                issues={volunteerIssues}
                token={session.token}
                onChanged={() => void loadData(session.user.role)}
              />
            )}
            {page === 'users' && <AdminUsersPage token={session.token} />}
          </ProtectedRoute>
        </div>
      </main>
    </div>
  )
}
