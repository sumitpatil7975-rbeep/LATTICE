import { FormEvent, useEffect, useMemo, useState } from 'react'
import { ApiError, AuthResponse, BootstrapStatus, Issue, IssueDetail, prettyCategory, prettyStatus, Report, RepairEvidence, request, Session, SocietalActivity, timeAgo, User, Role } from './api'
import { IssueMap } from './MapView'

type Page = 'overview' | 'report' | 'my-reports' | 'review' | 'authority-desk' | 'volunteer' | 'users' | 'password'
const categories = ['pothole', 'longitudinal_crack', 'transverse_crack', 'alligator_crack', 'broken_pavement', 'road_edge', 'open_manhole', 'waterlogging', 'other']
const allowedStatusChanges: Record<string, string[]> = {
  open: ['under_review', 'in_progress', 'resolved'],
  under_review: ['open', 'in_progress', 'resolved'],
  in_progress: ['under_review', 'resolved'],
  resolved: ['open'],
}

function AuthenticatedImage({ report, token, className, alt }: { report: Report; token: string; className: string; alt: string }) {
  const [src, setSrc] = useState('')
  const [unavailable, setUnavailable] = useState(false)
  useEffect(() => {
    let active = true
    let objectUrl = ''
    setSrc('')
    setUnavailable(false)
    const headers = new Headers({ Authorization: `Bearer ${token}` })
    void fetch(report.image_url, { headers, credentials: 'same-origin' })
      .then((response) => { if (!response.ok) throw new Error('Photo unavailable'); return response.blob() })
      .then((image) => {
        objectUrl = URL.createObjectURL(image)
        if (active) setSrc(objectUrl)
        else URL.revokeObjectURL(objectUrl)
      })
      .catch(() => { if (active) { setSrc(''); setUnavailable(true) } })
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [report.image_url, token])
  if (src) return <img className={className} src={src} alt={alt} />
  const placeholder = unavailable ? 'Photo unavailable' : 'Loading photo'
  return <div className={`${className} image-placeholder`} role="img" aria-label={`${alt}. ${placeholder}.`}><Icon name="camera" size={18} /><span>{placeholder}</span></div>
}

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, string> = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    pin: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    logout: '<path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/>',
    camera: '<path d="M14 5 12.5 3h-5L6 5H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-6Z"/><circle cx="12" cy="12" r="3.5"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="m10.85 12.15 8.65-8.65 2 2-2 2 1.5 1.5-2.5 2.5-1.5-1.5-3.3 3.3"/>',
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: paths[name] ?? paths.grid }} />
}

function App() {
  const [session, setSession] = useState<Session | null>(() => {
    try {
      const saved = sessionStorage.getItem('lattice-session')
      return saved ? JSON.parse(saved) as Session : null
    } catch { return null }
  })
  const [page, setPage] = useState<Page>('overview')
  const [issues, setIssues] = useState<Issue[]>([])
  const [authorityIssues, setAuthorityIssues] = useState<Issue[]>([])
  const [volunteerIssues, setVolunteerIssues] = useState<Issue[]>([])
  const [reports, setReports] = useState<Report[]>([])
  const [pending, setPending] = useState<Report[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const canReview = session?.user.role === 'admin' || session?.user.role === 'reviewer'
  const canManageIssues = session?.user.role === 'admin' || session?.user.role === 'authority'
  const canVolunteer = session?.user.role === 'ngo'

  const loadDashboard = async (active: Session) => {
    setError('')
    try {
      const managesIssues = active.user.role === 'admin' || active.user.role === 'authority'
      const supportsCommunity = active.user.role === 'ngo'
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
      if (active.user.role === 'admin' || active.user.role === 'reviewer') {
        setPending(await request<Report[]>('/api/v1/reports/pending', active.token))
      } else setPending([])
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) logout()
      else setError(cause instanceof Error ? cause.message : 'Could not load your dashboard')
    }
  }

  useEffect(() => { if (session) void loadDashboard(session) }, [session?.token])

  const openCount = useMemo(() => issues.length, [issues])
  const resolvedCount = useMemo(() => reports.filter((report) => report.status === 'verified').length, [reports])
  const logout = () => {
    sessionStorage.removeItem('lattice-session')
    setSession(null)
    setIssues([]); setAuthorityIssues([]); setVolunteerIssues([]); setReports([]); setPending([])
    setPage('overview')
  }

  const authenticate = (active: Session) => {
    sessionStorage.setItem('lattice-session', JSON.stringify(active))
    setSession(active)
    setError('')
  }

  if (!session) return <AuthScreen onAuthenticated={authenticate} />
  if (session.user.must_change_password) return <PasswordChangePage session={session} required onChanged={(active) => { authenticate(active); setPage('overview') }} onSignOut={logout} />
  if (page === 'password') return <PasswordChangePage session={session} onChanged={(active) => { authenticate(active); setPage('overview') }} onCancel={() => setPage('overview')} />

  const navItems: { id: Page; label: string; icon: string; count?: number }[] = [
    { id: 'overview', label: 'Overview', icon: 'grid' },
    ...(session.user.role === 'citizen' ? [
      { id: 'report' as Page, label: 'Report a hazard', icon: 'plus' },
      { id: 'my-reports' as Page, label: 'My reports', icon: 'list', count: reports.length || undefined },
    ] : []),
    { id: 'password', label: 'Change password', icon: 'key' },
    ...(canReview ? [{ id: 'review' as Page, label: 'Review queue', icon: 'check', count: pending.length || undefined }] : []),
    ...(canManageIssues ? [{ id: 'authority-desk' as Page, label: 'Authority desk', icon: 'pin', count: authorityIssues.length || undefined }] : []),
    ...(canVolunteer ? [{ id: 'volunteer' as Page, label: 'Community response', icon: 'pin', count: volunteerIssues.length || undefined }] : []),
    ...(session.user.role === 'admin' ? [{ id: 'users' as Page, label: 'User management', icon: 'list' }] : []),
  ]

  const onReviewed = async (message: string) => {
    setNotice(message)
    if (session) await loadDashboard(session)
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#home" onClick={(event) => { event.preventDefault(); setPage('overview') }}>
          <span className="brand-mark"><span></span><span></span><span></span></span>
          <span>LATTICE<small>COMMUNITY INFRASTRUCTURE</small></span>
        </a>
        <div className="side-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {navItems.map((item) => <button key={item.id} className={`nav-link ${page === item.id ? 'active' : ''}`} onClick={() => { setPage(item.id); setError(''); setNotice('') }}>
            <Icon name={item.icon} /><span>{item.label}</span>{item.count ? <b>{item.count}</b> : null}
          </button>)}
        </nav>
        <div className="side-footnote"><div className="side-spark">✳</div><strong>Safer streets start with seeing.</strong><span>Small reports. Visible progress. Better roads.</span></div>
        <div className="profile-row">
          <div className="avatar">{session.user.full_name.slice(0, 1).toUpperCase()}</div>
          <div className="profile-copy"><strong>{session.user.full_name}</strong><span>{session.user.role.replace('_', ' ')}</span></div>
          <button className="icon-button logout-button" title="Sign out" onClick={logout}><Icon name="logout" /></button>
        </div>
      </aside>
      <main className="main-area">
        <header className="topbar"><div className="breadcrumb"><span>LATTICE</span><span className="crumb-divider">/</span><strong>{navItems.find((item) => item.id === page)?.label}</strong></div><div className="topbar-right"><span className="live-dot"></span><span>Connected · changes are saved</span><div className="topbar-avatar">{session.user.full_name.slice(0, 1).toUpperCase()}</div></div></header>
        <div className="content-wrap">
          {error && <div className="alert error-alert" role="alert"><span>{error}</span><button onClick={() => setError('')}>Dismiss</button></div>}
          {notice && <div className="alert success-alert" role="status"><span>{notice}</span><button onClick={() => setNotice('')}>Dismiss</button></div>}
          {page === 'overview' && <OverviewPage user={session.user} issues={issues} reports={reports} openCount={openCount} resolvedCount={resolvedCount} canReport={session.user.role === 'citizen'} onReport={() => setPage('report')} onBrowse={() => setPage(session.user.role === 'ngo' ? 'volunteer' : session.user.role === 'authority' || session.user.role === 'admin' ? 'authority-desk' : session.user.role === 'reviewer' ? 'review' : 'my-reports')} />}
          {page === 'report' && <ReportPage token={session.token} onCreated={async () => { await loadDashboard(session); setPage('my-reports'); setNotice('Your report has been saved and sent to the review queue.') }} />}
          {page === 'my-reports' && <MyReportsPage reports={reports} issues={issues} token={session.token} />}
          {page === 'review' && canReview && <ReviewPage reports={pending} token={session.token} onReviewed={onReviewed} />}
          {page === 'authority-desk' && canManageIssues && <AuthorityDeskPage issues={authorityIssues} token={session.token} onChanged={() => { if (session) void loadDashboard(session) }} />}
          {page === 'volunteer' && canVolunteer && <VolunteerDeskPage issues={volunteerIssues} token={session.token} onChanged={() => { if (session) void loadDashboard(session) }} />}
          {page === 'users' && session.user.role === 'admin' && <AdminUsersPage token={session.token} />}
        </div>
      </main>
    </div>
  )
}

function AuthScreen({ onAuthenticated }: { onAuthenticated: (session: Session) => void }) {
  const [mode, setMode] = useState<'login' | 'register' | 'bootstrap'>('login')
  const [role, setRole] = useState<Role>('citizen')
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [setupSecret, setSetupSecret] = useState('')
  const [bootstrapAvailable, setBootstrapAvailable] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    void request<BootstrapStatus>('/api/v1/auth/bootstrap-status')
      .then(({ available }) => { setBootstrapAvailable(available); if (available) setMode('bootstrap') })
      .catch(() => setBootstrapAvailable(false))
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('')
    if (mode !== 'login' && password !== confirmPassword) {
      setBusy(false); setError('The passwords do not match.'); return
    }
    try {
      const path = mode === 'bootstrap' ? '/api/v1/auth/bootstrap' : mode === 'register' ? '/api/v1/auth/register' : '/api/v1/auth/login'
      const body = mode === 'bootstrap'
        ? { email, full_name: fullName, password, setup_secret: setupSecret }
        : mode === 'register'
          ? { email, full_name: fullName, password }
          : { email, password, role }
      const response = await request<AuthResponse>(path, undefined, { method: 'POST', body: JSON.stringify(body) })
      onAuthenticated({ token: response.access_token, user: response.user })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not sign you in')
    } finally { setBusy(false) }
  }

  function chooseRole(next: Role) {
    setRole(next)
    setError('')
    if (mode === 'register' && next !== 'citizen') setMode('login')
  }

  return <div className="auth-page">
    <div className="auth-left">
      <a className="brand auth-brand" href="#home"><span className="brand-mark"><span></span><span></span><span></span></span><span>LATTICE<small>COMMUNITY INFRASTRUCTURE</small></span></a>
      <div className="auth-copy"><span className="eyebrow"><i></i> EVERY STREET HAS A STORY</span><h1>Make the road<br /><em>better for everyone.</em></h1><p>A simple way to report what needs fixing, follow the response, and make progress visible to your community.</p><div className="auth-steps"><span><b>01</b> Spot a hazard</span><span><b>02</b> Share the location</span><span><b>03</b> Follow what happens</span></div></div>
      <div className="auth-bottom">Built for communities. Designed for safer journeys.</div>
    </div>
    <div className="auth-right"><div className="auth-card">
      <span className="eyebrow muted">COMMUNITY ROAD RESPONSE</span><h2>{mode === 'bootstrap' ? 'Set up LATTICE.' : mode === 'register' ? 'Create your account.' : 'Welcome to LATTICE.'}</h2>
      <p className="auth-subtitle">{mode === 'bootstrap' ? 'Create the first administrator account for this LATTICE workspace.' : mode === 'register' ? 'Create a citizen account to report hazards and follow progress.' : 'Sign in with the account created for your role.'}</p>
      {mode !== 'bootstrap' && <div className="role-tabs" aria-label="Account type">{([['citizen', 'Citizen'], ['reviewer', 'Reviewer'], ['authority', 'Authority'], ['ngo', 'NGO'], ['admin', 'Admin']] as [Role, string][]).map(([value, label]) => <button type="button" key={value} className={role === value ? 'selected' : ''} onClick={() => chooseRole(value)}>{label}</button>)}</div>}
      <form className="auth-form" onSubmit={(event) => void submit(event)}>
        {mode !== 'login' && <label>Full name<input autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} minLength={2} maxLength={120} required /></label>}
        <label>Email address<input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={320} required /></label>
        {mode === 'bootstrap' && <label>Administrator setup key<input type="password" autoComplete="off" value={setupSecret} onChange={(event) => setSetupSecret(event.target.value)} minLength={32} required /></label>}
        <label>{mode === 'register' ? 'Create password' : mode === 'bootstrap' ? 'Administrator password' : 'Password'}<input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(event) => setPassword(event.target.value)} minLength={12} maxLength={128} required /></label>
        {mode !== 'login' && <label>Confirm password<input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={12} maxLength={128} required /></label>}
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="primary-button full-button" disabled={busy}>{busy ? 'Please wait…' : mode === 'bootstrap' ? 'Create administrator' : mode === 'register' ? 'Create citizen account' : 'Sign in'}<Icon name="arrow" /></button>
      </form>
      {mode === 'login' && role === 'citizen' && <p className="auth-switch">New to LATTICE? <button onClick={() => { setMode('register'); setError('') }}>Create a citizen account</button></p>}
      {mode === 'login' && role !== 'citizen' && <p className="auth-switch">Staff accounts are created by a LATTICE administrator.</p>}
      {mode === 'register' && <p className="auth-switch">Already registered? <button onClick={() => { setMode('login'); setError('') }}>Sign in</button></p>}
      {mode !== 'bootstrap' && bootstrapAvailable && <p className="auth-switch"><button onClick={() => { setMode('bootstrap'); setError('') }}>First-time administrator setup</button></p>}
      <p className="privacy-note">Passwords are hashed by LATTICE and are never shown to other account types. Staff accounts must change their temporary password after signing in.</p>
    </div><div className="auth-credit">LATTICE <span>·</span> Community response platform</div></div>
  </div>
}

function PasswordChangePage({ session, onChanged, onSignOut, onCancel, required = false }: { session: Session; onChanged: (session: Session) => void; onSignOut?: () => void; onCancel?: () => void; required?: boolean }) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault(); setError('')
    if (newPassword !== confirmPassword) { setError('The new passwords do not match.'); return }
    setBusy(true)
    try {
      const updated = await request<AuthResponse>('/api/v1/auth/password', session.token, {
        method: 'POST', body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      })
      onChanged({ token: updated.access_token, user: updated.user })
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not change your password') }
    finally { setBusy(false) }
  }

  return <div className="password-setup-page"><div className="password-setup-card"><a className="brand auth-brand" href="#home"><span className="brand-mark"><span></span><span></span><span></span></span><span>LATTICE<small>COMMUNITY INFRASTRUCTURE</small></span></a><span className="eyebrow muted">SECURE YOUR ACCOUNT</span><h1>{required ? 'Set a new password' : 'Change password'}<span className="heading-period">.</span></h1><p>{required ? 'Your administrator created a temporary password. Choose a private password before continuing.' : 'Choose a new password for your LATTICE account.'}</p><form className="auth-form" onSubmit={(event) => void submit(event)}><label>{required ? 'Temporary password' : 'Current password'}<input type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required /></label><label>New password<input type="password" autoComplete="new-password" minLength={12} maxLength={128} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required /></label><label>Confirm new password<input type="password" autoComplete="new-password" minLength={12} maxLength={128} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required /></label>{error && <div className="form-error" role="alert">{error}</div>}<button className="primary-button full-button" disabled={busy}>{busy ? 'Saving…' : 'Save new password'}<Icon name="arrow" /></button></form>{required ? <button className="reject-button" onClick={onSignOut}>Sign out</button> : <button className="reject-button" onClick={onCancel}>Cancel</button>}</div></div>
}

function AdminUsersPage({ token }: { token: string }) {
  const [users, setUsers] = useState<User[]>([])
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'reviewer' | 'authority' | 'ngo' | 'admin'>('reviewer')
  const [createdCredentials, setCreatedCredentials] = useState<{ email: string; password: string } | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const loadUsers = async () => setUsers(await request<User[]>('/api/v1/admin/users', token))
  useEffect(() => { void loadUsers().catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not load accounts')) }, [token])

  async function create(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      await request<User>('/api/v1/admin/users', token, { method: 'POST', body: JSON.stringify({ full_name: fullName, email, password, role }) })
      setCreatedCredentials({ email, password })
      setFullName(''); setEmail(''); setPassword('')
      await loadUsers()
      setNotice('Account created. Share these temporary credentials privately; the user must change the password at first sign-in.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not create account') }
    finally { setBusy(false) }
  }

  return <>
    <div className="page-heading"><div><span className="eyebrow muted">ACCOUNT ACCESS</span><h1>User management<span className="heading-period">.</span></h1><p>Create accounts for reviewers, authorities, and other administrators.</p></div><div className="small-stat"><strong>{users.length.toString().padStart(2, '0')}</strong><span>Accounts</span></div></div>
    {error && <div className="form-error" role="alert">{error}</div>}{notice && <div className="alert success-alert" role="status">{notice}</div>}
    {createdCredentials && <div className="credential-note" role="status"><div><strong>Temporary credentials for {createdCredentials.email}</strong><p>Shown only in this admin session. Give them to the account owner through a private channel.</p><span>Password <code>{createdCredentials.password}</code></span></div><button className="text-button" onClick={() => setCreatedCredentials(null)}>Hide credentials</button></div>}
    <div className="user-management-grid"><form className="panel staff-form" onSubmit={(event) => void create(event)}><div className="form-section-heading"><span className="step-number">+</span><div><h2>Create staff account</h2><p>Staff roles are assigned by an administrator.</p></div></div><label className="field-label">Full name<input autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} minLength={2} maxLength={120} required /></label><label className="field-label">Email address<input type="email" autoComplete="off" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={320} required /></label><label className="field-label">Account type<select value={role} onChange={(event) => setRole(event.target.value as typeof role)}><option value="reviewer">Reviewer</option><option value="authority">Authority</option><option value="ngo">NGO / Volunteer</option><option value="admin">Administrator</option></select></label><label className="field-label">Temporary password<input type="password" autoComplete="new-password" minLength={12} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} required /><small>At least 12 characters. The account owner will change it at first sign-in.</small></label><button className="primary-button full-button" disabled={busy}>{busy ? 'Creating…' : 'Create account'}<Icon name="arrow" /></button></form>
      <section className="panel user-list-panel"><div className="panel-heading"><div><span className="eyebrow muted">LATTICE ACCOUNTS</span><h2>Registered users</h2></div><button className="text-button" onClick={() => void loadUsers().catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not refresh accounts'))}>Refresh <Icon name="arrow" size={15} /></button></div>{users.length ? <div className="user-list">{users.map((user) => <div className="user-row" key={user.id}><span className="avatar">{user.full_name.slice(0, 1).toUpperCase()}</span><div><strong>{user.full_name}</strong><small>{user.email}</small></div><span className={`status-pill ${user.role}`}>{user.role.replace('_', ' ')}</span>{user.must_change_password && <small className="password-status">Temporary password active</small>}</div>)}</div> : <div className="empty-list"><h2>No accounts yet</h2><p>Create the first staff account after administrator setup.</p></div>}</section></div>
  </>
}

function OverviewPage({ user, issues, reports, openCount, resolvedCount, canReport, onReport, onBrowse }: { user: User; issues: Issue[]; reports: Report[]; openCount: number; resolvedCount: number; canReport: boolean; onReport: () => void; onBrowse: () => void }) {
  const firstName = user.full_name.split(' ')[0]
  const recent = issues.slice(0, 4)
  return <>
    <div className="page-heading"><div><span className="eyebrow muted">YOUR COMMUNITY AT A GLANCE</span><h1>Good day, {firstName}<span className="heading-period">.</span></h1><p>Here's what's happening on the roads around you.</p></div>{canReport && <button className="primary-button" onClick={onReport}><Icon name="plus" /> Report a hazard</button>}</div>
    <section className="stat-grid" aria-label="Community report summary">
      <StatCard label="Active road issues" value={String(openCount).padStart(2, '0')} note="Verified and awaiting action" icon="pin" tone="coral" />
      <StatCard label="Your contributions" value={String(reports.length).padStart(2, '0')} note="Reports you've submitted" icon="list" tone="green" />
      <StatCard label="Verified reports" value={String(resolvedCount).padStart(2, '0')} note="Added to the public map" icon="check" tone="sand" />
    </section>
    <section className="dashboard-grid">
      <div className="panel map-panel"><div className="panel-heading"><div><span className="eyebrow muted">LIVE ISSUE MAP</span><h2>Roads near your community</h2></div><button className="text-button" onClick={onBrowse}>Explore issues <Icon name="arrow" size={15} /></button></div>
        <IssueMap issues={issues} />
        <div className="map-footer"><span><i className="legend-dot open"></i> Open</span><span><i className="legend-dot progress"></i> In progress</span><span className="map-provider">Map data © OpenStreetMap</span></div>
      </div>
      <div className="panel activity-panel"><div className="panel-heading"><div><span className="eyebrow muted">LATEST UPDATES</span><h2>Community activity</h2></div><button className="round-arrow" onClick={onBrowse} aria-label="View all reports"><Icon name="arrow" size={16} /></button></div>
        {recent.length ? <div className="activity-list">{recent.map((issue) => <ActivityItem key={issue.id} issue={issue} />)}</div> : <div className="empty-activity"><span className="empty-icon"><Icon name="pin" size={20} /></span><strong>A clear road is a good start.</strong><p>Verified road issues will appear here as the community reports them.</p><button className="text-button" onClick={onReport}>Submit the first report <Icon name="arrow" size={15} /></button></div>}
      </div>
    </section>
    <div className="bottom-note"><span className="note-mark">✳</span><span><strong>Every report helps build a clearer picture.</strong> Reports are reviewed by the community team before appearing on the public map.</span><button onClick={onBrowse}>See your reports <Icon name="arrow" size={15} /></button></div>
  </>
}

function StatCard({ label, value, note, icon, tone }: { label: string; value: string; note: string; icon: string; tone: string }) {
  return <div className="stat-card"><div className="stat-top"><span>{label}</span><span className={`stat-icon ${tone}`}><Icon name={icon} size={17} /></span></div><div className="stat-value">{value}</div><div className="stat-note"><i className={`legend-dot ${tone === 'coral' ? 'open' : tone === 'green' ? 'verified' : 'progress'}`}></i>{note}</div></div>
}

function ActivityItem({ issue }: { issue: Issue }) {
  return <div className="activity-item"><span className={`activity-icon ${issue.status}`}><Icon name={issue.status === 'resolved' ? 'check' : 'pin'} size={16} /></span><div className="activity-copy"><div className="activity-title-row"><strong>{prettyCategory(issue.category)}</strong><span className={`status-pill ${issue.status}`}>{prettyStatus(issue.status)}</span></div><p>{issue.description}</p><span className="activity-meta">{issue.report_count} {issue.report_count === 1 ? 'report' : 'reports'} <i>·</i> {timeAgo(issue.updated_at)}</span></div></div>
}

function CommunityActivityFeed({ issueId, token }: { issueId: string; token: string }) {
  const [open, setOpen] = useState(false)
  const [activities, setActivities] = useState<SocietalActivity[]>([])
  const [error, setError] = useState('')
  async function toggle() {
    if (open) { setOpen(false); return }
    if (!activities.length) {
      try { setActivities(await request<SocietalActivity[]>(`/api/v1/issues/${issueId}/societal-activity`, token)); setError('') }
      catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load community activity'); return }
    }
    setOpen(true)
  }
  return <div className="community-activity"><button className="text-button" onClick={() => void toggle()}>{open ? 'Hide community activity' : 'View community activity'} <Icon name="arrow" size={14} /></button>{error && <span className="activity-error" role="alert">{error}</span>}{open && <div className="community-activity-list">{activities.length ? activities.map((activity) => <div className="community-activity-item" key={activity.id}><strong>{activity.action === 'claimed' ? `${activity.actor_name} volunteered` : `${activity.actor_name} · ${activity.action === 'escalate' ? 'escalated' : 'community update'}`}</strong><p>{activity.note}</p><small>{timeAgo(activity.created_at)}</small></div>) : <p>No community activity has been recorded yet.</p>}</div>}</div>
}

function RepairEvidenceUpload({ issueId, kind, token, onUploaded }: { issueId: string; kind: 'before' | 'after'; token: string; onUploaded: () => void | Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function upload(file: File | undefined, input: HTMLInputElement) {
    if (!file) return
    setBusy(true); setError('')
    const form = new FormData()
    form.append('kind', kind); form.append('image', file)
    try { await request<RepairEvidence>(`/api/v1/issues/${issueId}/evidence`, token, { method: 'POST', body: form }); await onUploaded() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not upload repair photo') }
    finally { setBusy(false); input.value = '' }
  }
  return <label className="evidence-upload"><span>{busy ? 'Uploading…' : `Upload ${kind} photo`}</span><input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(event) => void upload(event.target.files?.[0], event.currentTarget)} />{error && <small role="alert">{error}</small>}</label>
}

function ReportPage({ token, onCreated }: { token: string; onCreated: () => void | Promise<void> }) {
  const [category, setCategory] = useState('pothole')
  const [description, setDescription] = useState('')
  const [severity, setSeverity] = useState('unspecified')
  const [latitude, setLatitude] = useState('')
  const [longitude, setLongitude] = useState('')
  const [image, setImage] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => () => { if (imagePreview) URL.revokeObjectURL(imagePreview) }, [imagePreview])

  function chooseImage(file?: File) {
    if (!file) return
    if (!file.type.startsWith('image/')) { setError('Choose a photo file.'); return }
    setImage(file); setError('')
    setImagePreview(URL.createObjectURL(file))
  }
  function useLocation() {
    setError('')
    if (!navigator.geolocation) { setError('Location services are not available in this browser.'); return }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setLatitude(coords.latitude.toFixed(6)); setLongitude(coords.longitude.toFixed(6)) },
      () => setError('We could not read your location. You can enter the coordinates manually.'),
      { enableHighAccuracy: true, timeout: 12000 },
    )
  }
  async function submit(event: FormEvent) {
    event.preventDefault(); setError('')
    if (!image) { setError('Add a photo so the review team can assess the report.'); return }
    if (!latitude || !longitude) { setError('Add a location or use your current location.'); return }
    const form = new FormData()
    form.append('category', category); form.append('description', description); form.append('severity', severity)
    form.append('latitude', latitude); form.append('longitude', longitude); form.append('image', image)
    setBusy(true)
    try { await request<Report>('/api/v1/reports', token, { method: 'POST', body: form }); await onCreated() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not submit your report') }
    finally { setBusy(false) }
  }
  return <>
    <div className="page-heading compact-heading"><div><span className="eyebrow muted">HELP YOUR COMMUNITY RESPOND</span><h1>Report a road hazard<span className="heading-period">.</span></h1><p>Share a clear photo and location. Your report will be reviewed before it appears on the map.</p></div></div>
    <form className="report-layout" onSubmit={submit}>
      <div className="panel report-form-panel">
        <div className="form-section-heading"><span className="step-number">01</span><div><h2>What did you find?</h2><p>Choose the closest match and add a short description.</p></div></div>
        <label className="field-label">Hazard type<select value={category} onChange={(e) => setCategory(e.target.value)}>{categories.map((value) => <option key={value} value={value}>{prettyCategory(value)}</option>)}</select></label>
        <label className="field-label">What should the review team know?<textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="For example: a deep pothole near the bus stop, difficult for cyclists to avoid…" minLength={8} maxLength={2000} rows={4} required /></label>
        <div className="severity-block"><span className="field-label-text">How serious does it seem?</span><div className="severity-options">{[['unspecified', 'Not sure'], ['low', 'Low'], ['moderate', 'Moderate'], ['high', 'High']].map(([value, label]) => <button type="button" key={value} className={severity === value ? 'severity-choice selected' : 'severity-choice'} onClick={() => setSeverity(value)}>{label}</button>)}</div><span className="field-hint">This is your estimate. A reviewer will confirm it.</span></div>
        <div className="form-section-heading location-heading"><span className="step-number">02</span><div><h2>Where is it?</h2><p>Use your current location or enter map coordinates.</p></div></div>
        <button className="location-button" type="button" onClick={useLocation}><Icon name="pin" /><span>Use my current location</span><small>GPS</small></button>
        <div className="coordinate-grid"><label className="field-label">Latitude<input type="number" step="any" min="-90" max="90" value={latitude} onChange={(e) => setLatitude(e.target.value)} placeholder="12.9716" required /></label><label className="field-label">Longitude<input type="number" step="any" min="-180" max="180" value={longitude} onChange={(e) => setLongitude(e.target.value)} placeholder="77.5946" required /></label></div>
      </div>
      <div className="report-side-column">
        <div className="panel photo-panel"><div className="form-section-heading"><span className="step-number">03</span><div><h2>Add a photo</h2><p>Private photo · saved with your report</p></div></div>
          <label className={`upload-zone ${imagePreview ? 'has-image' : ''}`}>{imagePreview ? <img src={imagePreview} alt="Selected road hazard" /> : <><span className="upload-icon"><Icon name="camera" size={21} /></span><strong>Choose a photo</strong><span>or drag and drop here</span><small>Photo helps people understand the issue</small></>}<input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={(e) => chooseImage(e.target.files?.[0])} /></label>
          {image && <button type="button" className="remove-photo" onClick={() => { setImage(null); setImagePreview('') }}>Remove photo</button>}
        </div>
        <div className="review-info"><span className="info-mark">✳</span><p><strong>What happens next?</strong><br />A reviewer checks the details and groups reports that point to the same issue. You can follow any status updates under My reports.</p></div>
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="primary-button full-button submit-report" disabled={busy}>{busy ? 'Submitting…' : 'Submit report'}<Icon name="arrow" /></button>
        <span className="form-footnote">Your report is shared with the LATTICE community team.</span>
      </div>
    </form>
  </>
}

function MyReportsPage({ reports, issues, token }: { reports: Report[]; issues: Issue[]; token: string }) {
  const [filter, setFilter] = useState('all')
  const [detail, setDetail] = useState<IssueDetail | null>(null)
  const [error, setError] = useState('')
  const filtered = reports.filter((report) => filter === 'all' || report.status === filter)
  const issueById = new Map(issues.map((issue) => [issue.id, issue]))
  async function viewIssue(id: string) {
    try { setDetail(await request<IssueDetail>(`/api/v1/issues/${id}`, token)); setError('') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load issue details') }
  }
  return <>
    <div className="page-heading"><div><span className="eyebrow muted">YOUR COMMUNITY CONTRIBUTIONS</span><h1>My reports<span className="heading-period">.</span></h1><p>Follow each report from review through resolution.</p></div><div className="small-stat"><strong>{reports.length.toString().padStart(2, '0')}</strong><span>Total reports</span></div></div>
    <div className="list-toolbar"><div className="filter-tabs">{[['all', 'All reports'], ['pending_review', 'In review'], ['verified', 'Verified'], ['rejected', 'Not approved']].map(([value, label]) => <button className={filter === value ? 'selected' : ''} key={value} onClick={() => setFilter(value)}>{label}{value === 'all' ? <span>{reports.length}</span> : null}</button>)}</div><span className="list-result-count">{filtered.length} {filtered.length === 1 ? 'report' : 'reports'}</span></div>
    {error && <div className="form-error" role="alert">{error}</div>}
    {filtered.length ? <div className="report-list">{filtered.map((report) => {
      const linked = report.issue_id ? issueById.get(report.issue_id) : undefined
      return <article className="report-card" key={report.id}>
        <AuthenticatedImage className="report-thumb" token={token} report={report} alt={`Reported ${prettyCategory(report.category)}`} />
        <div className="report-card-main"><div className="report-title-line"><h2>{prettyCategory(report.category)}</h2><span className={`status-pill ${report.status}`}>{prettyStatus(report.status)}</span></div><p>{report.description}</p><div className="report-meta"><span><Icon name="pin" size={14} /> {report.latitude.toFixed(4)}, {report.longitude.toFixed(4)}</span><span><Icon name="clock" size={14} /> {timeAgo(report.created_at)}</span></div>
          {report.reviewer_note && <div className="reviewer-note"><strong>Review note:</strong> {report.reviewer_note}</div>}
          {report.issue_id && <button className="text-button linked-issue" onClick={() => void viewIssue(report.issue_id!)}>Issue {report.issue_id.slice(0, 8)} · {linked ? prettyStatus(linked.status) : 'view issue history'} <Icon name="arrow" size={14} /></button>}
        </div>
      </article>
    })}</div> : <div className="empty-list"><span className="empty-icon"><Icon name="list" size={20} /></span><h2>{reports.length ? 'No reports in this view.' : 'Your report journey starts here.'}</h2><p>{reports.length ? 'Try another filter to see your reports.' : 'When you submit a road hazard, its review and status updates will appear on this page.'}</p></div>}
    {detail && <div className="modal-backdrop" onClick={() => setDetail(null)}><div className="detail-modal" role="dialog" aria-modal="true" aria-label="Issue history" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setDetail(null)}>×</button><span className="eyebrow muted">ISSUE HISTORY</span><h2>{prettyCategory(detail.category)}</h2><p>{detail.description}</p><div className="timeline">{detail.events.map((event) => <div className="timeline-event" key={event.id}><span></span><div><strong>{event.from_status ? `${prettyStatus(event.from_status)} → ` : ''}{prettyStatus(event.to_status)}</strong><small>{new Date(event.created_at).toLocaleString()}</small>{event.note && <p>{event.note}</p>}</div></div>)}</div>{detail.repair_evidence.length > 0 && <div className="repair-evidence-gallery"><h3>Repair photos</h3>{detail.repair_evidence.map((evidence) => <figure key={evidence.id}><img src={evidence.image_url} alt={`${evidence.kind} road repair`} /><figcaption><strong>{evidence.kind === 'before' ? 'Before repair' : 'After repair'}</strong>{evidence.note && <span>{evidence.note}</span>}</figcaption></figure>)}</div>}</div></div>}
  </>
}

function ReviewPage({ reports, token, onReviewed }: { reports: Report[]; token: string; onReviewed: (message: string) => void | Promise<void> }) {
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [notes, setNotes] = useState<Record<string, string>>({})
  async function review(report: Report, decision: 'verify' | 'reject', duplicate?: string) {
    setError(''); setBusyId(report.id)
    try {
      await request<Report>(`/api/v1/reports/${report.id}/review`, token, { method: 'POST', body: JSON.stringify({ decision, note: notes[report.id]?.trim() || null, duplicate_of_issue_id: duplicate ?? null }) })
      await onReviewed(decision === 'verify' ? duplicate ? 'Report attached to the existing issue.' : 'Report verified and added to the public issue map.' : 'Report marked as not approved.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not review this report') }
    finally { setBusyId('') }
  }
  return <>
    <div className="page-heading"><div><span className="eyebrow muted">COMMUNITY MODERATION</span><h1>Review queue<span className="heading-period">.</span></h1><p>Check the submitted photo and details before adding an issue to the public map.</p></div><div className="small-stat"><strong>{reports.length.toString().padStart(2, '0')}</strong><span>Awaiting review</span></div></div>
    {error && <div className="form-error" role="alert">{error}</div>}
    {reports.length ? <div className="review-list">{reports.map((report) => <article className="review-card" key={report.id}>
      <AuthenticatedImage className="review-photo" token={token} report={report} alt={`Submitted ${prettyCategory(report.category)}`} />
      <div className="review-card-content"><div className="review-card-title"><div><span className="eyebrow muted">SUBMITTED {timeAgo(report.created_at).toUpperCase()}</span><h2>{prettyCategory(report.category)}</h2></div><span className={`severity-tag ${report.severity}`}>{report.severity === 'unspecified' ? 'Severity not set' : `${prettyCategory(report.severity)} severity`}</span></div>
        <p>{report.description}</p><div className="report-meta"><span><Icon name="pin" size={14} /> {report.latitude.toFixed(5)}, {report.longitude.toFixed(5)}</span><span>Photo checked for file type and size</span></div>
        {report.ai_analysis && <div className={`ai-suggestion ${report.ai_analysis.status}`}><strong>{report.ai_analysis.status === 'complete' ? 'AI-assisted first look' : report.ai_analysis.status === 'no_detection' ? 'AI found no clear damage' : 'AI analysis unavailable'}</strong>{report.ai_analysis.status === 'complete' && <span>{prettyCategory(report.ai_analysis.suggested_category ?? 'other')} · {prettyCategory(report.ai_analysis.suggested_severity ?? 'unspecified')} initial severity · {Math.round((report.ai_analysis.confidence ?? 0) * 100)}% model confidence · {report.ai_analysis.detections} detection{report.ai_analysis.detections === 1 ? '' : 's'}</span>}<small>{report.ai_analysis.note}</small></div>}
        <label className="review-note-field">Reviewer note (optional)<input value={notes[report.id] ?? ''} onChange={(event) => setNotes((previous) => ({ ...previous, [report.id]: event.target.value }))} maxLength={1000} placeholder="Add context for the reporter" /></label>
        {report.candidate_issues?.length ? <div className="duplicate-box"><div><strong>Possible existing issue nearby</strong><span>Within 50 metres · same category</span></div>{report.candidate_issues.map((issue) => <div className="candidate-row" key={issue.id}><span>{issue.report_count} reports · {prettyStatus(issue.status)}</span><button className="secondary-button small" disabled={busyId === report.id} onClick={() => void review(report, 'verify', issue.id)}>Attach to this issue</button></div>)}</div> : <div className="no-duplicate"><span className="match-check"><Icon name="check" size={13} /></span>No likely duplicate found nearby</div>}
        <div className="review-actions"><button className="primary-button small" disabled={busyId === report.id} onClick={() => void review(report, 'verify')}><Icon name="check" size={15} /> Verify report</button><button className="reject-button" disabled={busyId === report.id} onClick={() => void review(report, 'reject')}>Not approved</button></div>
      </div>
    </article>)}</div> : <div className="empty-list"><span className="empty-icon"><Icon name="check" size={20} /></span><h2>You're all caught up.</h2><p>New community reports will appear here when they are ready for review.</p></div>}
  </>
}

function VolunteerDeskPage({ issues, token, onChanged }: { issues: Issue[]; token: string; onChanged: () => void | Promise<void> }) {
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function claim(issue: Issue) {
    setError(''); setNotice(''); setBusyId(issue.id)
    try {
      await request<Issue>(`/api/v1/issues/${issue.id}/volunteer`, token, { method: 'POST' })
      setNotice('Your organization is now supporting this issue.')
      await onChanged()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not take this issue') }
    finally { setBusyId('') }
  }

  async function addActivity(issue: Issue, action: 'update' | 'escalate') {
    setError(''); setNotice(''); setBusyId(issue.id)
    try {
      await request(`/api/v1/issues/${issue.id}/societal-activity`, token, {
        method: 'POST', body: JSON.stringify({ action, note: notes[issue.id]?.trim() }),
      })
      setNotes((previous) => ({ ...previous, [issue.id]: '' }))
      setNotice(action === 'escalate' ? 'Your escalation was recorded.' : 'Your community activity was recorded.')
      await onChanged()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not record this update') }
    finally { setBusyId('') }
  }

  return <>
    <div className="page-heading"><div><span className="eyebrow muted">NGO & VOLUNTEER RESPONSE</span><h1>Community response<span className="heading-period">.</span></h1><p>Support an unresolved issue, record your work, or escalate a hazard that still needs attention.</p></div><div className="small-stat"><strong>{issues.length.toString().padStart(2, '0')}</strong><span>Unresolved issues</span></div></div>
    {error && <div className="form-error" role="alert">{error}</div>}{notice && <div className="alert success-alert" role="status">{notice}</div>}
    <div className="volunteer-list">{issues.length ? issues.map((issue) => <article className="panel volunteer-card" key={issue.id}>
      <div className="volunteer-card-heading"><div><span className="eyebrow muted">{issue.report_count} {issue.report_count === 1 ? 'COMMUNITY REPORT' : 'COMMUNITY REPORTS'} · {timeAgo(issue.updated_at).toUpperCase()}</span><h2>{prettyCategory(issue.category)}</h2></div><span className={`status-pill ${issue.status}`}>{prettyStatus(issue.status)}</span></div>
      <p>{issue.description}</p><div className="report-meta"><span><Icon name="pin" size={14} /> {issue.latitude.toFixed(5)}, {issue.longitude.toFixed(5)}</span><span className="volunteer-availability">{issue.volunteered_by_me ? 'Your organization is supporting this issue' : issue.volunteer_assigned ? 'Another organization is supporting this issue' : 'Open for community support'}</span></div>
      {!issue.volunteer_assigned && <button className="primary-button small" disabled={busyId === issue.id} onClick={() => void claim(issue)}>{busyId === issue.id ? 'Saving…' : 'Volunteer to support'}<Icon name="arrow" size={14} /></button>}
      {issue.volunteer_assigned && <CommunityActivityFeed issueId={issue.id} token={token} />}
      {issue.volunteered_by_me && <div className="volunteer-update"><label className="review-note-field">Community update<textarea value={notes[issue.id] ?? ''} onChange={(event) => setNotes((previous) => ({ ...previous, [issue.id]: event.target.value }))} minLength={8} maxLength={1000} rows={2} placeholder="Describe the outreach, check, or support your organization provided." /></label><div className="review-actions"><button className="primary-button small" disabled={busyId === issue.id || (notes[issue.id] ?? '').trim().length < 8} onClick={() => void addActivity(issue, 'update')}>Record activity</button><button className="reject-button" disabled={busyId === issue.id || (notes[issue.id] ?? '').trim().length < 8} onClick={() => void addActivity(issue, 'escalate')}>Escalate to authorities</button></div></div>}
    </article>) : <div className="empty-list"><span className="empty-icon"><Icon name="check" size={20} /></span><h2>No active issues right now.</h2><p>Verified unresolved road issues will appear here when they need community support.</p></div>}</div>
  </>
}

function AuthorityDeskPage({ issues, token, onChanged }: { issues: Issue[]; token: string; onChanged: () => void | Promise<void> }) {
  const [savingId, setSavingId] = useState('')
  const [error, setError] = useState('')
  async function update(issue: Issue, next: string) {
    setError(''); setSavingId(issue.id)
    try {
      await request<IssueDetail>(`/api/v1/issues/${issue.id}/status`, token, {
        method: 'PATCH', body: JSON.stringify({ status: next, note: `Status updated by ${next.replace(/_/g, ' ')} response workflow.` }),
      })
      await onChanged()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not update issue status') }
    finally { setSavingId('') }
  }
  return <>
    <div className="page-heading"><div><span className="eyebrow muted">VERIFIED COMMUNITY ISSUES</span><h1>Authority desk<span className="heading-period">.</span></h1><p>Update the response status so reporters can see what is happening.</p></div><div className="small-stat"><strong>{issues.length.toString().padStart(2, '0')}</strong><span>Open issues</span></div></div>
    {error && <div className="form-error" role="alert">{error}</div>}
    <div className="authority-desk-layout"><div className="authority-issue-list">{issues.length ? issues.map((issue) => <article className="authority-issue" key={issue.id}>
      <div className="authority-issue-top"><span className={`activity-icon ${issue.status}`}><Icon name="pin" size={16} /></span><div><strong>{prettyCategory(issue.category)}</strong><span>{issue.report_count} {issue.report_count === 1 ? 'community report' : 'community reports'} · {timeAgo(issue.created_at)}</span></div><span className={`status-pill ${issue.status}`}>{prettyStatus(issue.status)}</span></div>
      <p>{issue.description}</p><div className="authority-issue-bottom"><span><Icon name="pin" size={14} /> {issue.latitude.toFixed(5)}, {issue.longitude.toFixed(5)}</span><label>Update status<select value={issue.status} disabled={savingId === issue.id} onChange={(event) => void update(issue, event.target.value)}><option value={issue.status}>{prettyStatus(issue.status)}</option>{(allowedStatusChanges[issue.status] ?? []).map((status) => <option key={status} value={status} disabled={status === 'resolved' && !issue.after_repair_proof}>{prettyStatus(status)}</option>)}</select></label></div>
      <div className="repair-evidence-controls"><div><strong>Repair evidence</strong><span>{issue.after_repair_proof ? 'After photo uploaded; this issue can be marked resolved.' : 'Add an after photo before marking the issue resolved.'}</span></div><RepairEvidenceUpload issueId={issue.id} kind="before" token={token} onUploaded={onChanged} /><RepairEvidenceUpload issueId={issue.id} kind="after" token={token} onUploaded={onChanged} /></div>
      {issue.volunteer_assigned && <CommunityActivityFeed issueId={issue.id} token={token} />}
    </article>) : <div className="empty-list"><span className="empty-icon"><Icon name="check" size={20} /></span><h2>No active issues right now.</h2><p>Verified community issues will appear here for a response update.</p></div>}</div><div className="authority-map-panel"><div className="panel-heading"><div><span className="eyebrow muted">ISSUE LOCATIONS</span><h2>On the map</h2></div></div><IssueMap issues={issues} /></div></div>
  </>
}

export default App
