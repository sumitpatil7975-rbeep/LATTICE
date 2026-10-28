import { FormEvent, useEffect, useMemo, useState } from 'react'
import { ApiError, Issue, IssueDetail, prettyCategory, prettyStatus, Report, request, timeAgo, User } from './api'
import { IssueMap } from './MapView'

type Session = { token: string; user: User }
type Page = 'overview' | 'report' | 'my-reports' | 'review' | 'authority-desk'
const categories = ['pothole', 'longitudinal_crack', 'transverse_crack', 'alligator_crack', 'broken_pavement', 'road_edge', 'open_manhole', 'waterlogging', 'other']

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
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: paths[name] ?? paths.grid }} />
}

function DemoImage({ alt, className }: { alt: string; className: string }) {
  return <div className={`${className} image-placeholder`} role="img" aria-label={`${alt}. Photo storage is a draft.`}>
    <Icon name="camera" size={18} /><span>Demo photo slot</span>
  </div>
}

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [page, setPage] = useState<Page>('overview')
  const [issues, setIssues] = useState<Issue[]>([])
  const [reports, setReports] = useState<Report[]>([])
  const [pending, setPending] = useState<Report[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const canReview = session?.user.role === 'admin' || session?.user.role === 'reviewer'
  const canManageIssues = session?.user.role === 'admin' || session?.user.role === 'authority'

  const loadDashboard = async (active: Session) => {
    setError('')
    try {
      const [issueRows, reportRows] = await Promise.all([
        request<Issue[]>('/api/v1/issues?limit=100'),
        request<Report[]>('/api/v1/reports/mine', active.token),
      ])
      setIssues(issueRows)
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
    setSession(null)
    setIssues([]); setReports([]); setPending([])
    setPage('overview')
  }

  if (!session) return <AuthScreen onAuthenticated={setSession} />

  const navItems: { id: Page; label: string; icon: string; count?: number }[] = [
    { id: 'overview', label: 'Overview', icon: 'grid' },
    { id: 'report', label: 'Report a hazard', icon: 'plus' },
    { id: 'my-reports', label: 'My reports', icon: 'list', count: reports.length || undefined },
    ...(canReview ? [{ id: 'review' as Page, label: 'Review queue', icon: 'check', count: pending.length || undefined }] : []),
    ...(canManageIssues ? [{ id: 'authority-desk' as Page, label: 'Authority desk', icon: 'pin', count: issues.length || undefined }] : []),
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
        <header className="topbar"><div className="breadcrumb"><span>LATTICE</span><span className="crumb-divider">/</span><strong>{navItems.find((item) => item.id === page)?.label}</strong></div><div className="topbar-right"><span className="live-dot"></span><span>Interactive demo · storage draft</span><div className="topbar-avatar">{session.user.full_name.slice(0, 1).toUpperCase()}</div></div></header>
        <div className="content-wrap">
          {error && <div className="alert error-alert" role="alert"><span>{error}</span><button onClick={() => setError('')}>Dismiss</button></div>}
          {notice && <div className="alert success-alert" role="status"><span>{notice}</span><button onClick={() => setNotice('')}>Dismiss</button></div>}
          {page === 'overview' && <OverviewPage user={session.user} issues={issues} reports={reports} openCount={openCount} resolvedCount={resolvedCount} onReport={() => setPage('report')} onBrowse={() => setPage('my-reports')} />}
          {page === 'report' && <ReportPage token={session.token} onCreated={async () => { await loadDashboard(session); setPage('my-reports'); setNotice('Added to this session’s demo review queue. It will reset when you refresh.') }} />}
          {page === 'my-reports' && <MyReportsPage reports={reports} issues={issues} token={session.token} />}
          {page === 'review' && canReview && <ReviewPage reports={pending} token={session.token} onReviewed={onReviewed} />}
          {page === 'authority-desk' && canManageIssues && <AuthorityDeskPage issues={issues} token={session.token} onChanged={() => { if (session) void loadDashboard(session) }} />}
        </div>
      </main>
    </div>
  )
}

function AuthScreen({ onAuthenticated }: { onAuthenticated: (session: Session) => void }) {
  const demoRoles: { role: User['role']; name: string; detail: string }[] = [
    { role: 'citizen', name: 'Citizen', detail: 'Report hazards and follow community issues' },
    { role: 'reviewer', name: 'Reviewer', detail: 'Review reports and flag possible duplicates' },
    { role: 'authority', name: 'Authority', detail: 'Update the response status on open issues' },
  ]
  function enterDemo(role: User['role'], name: string) {
    onAuthenticated({ token: `demo:${role}`, user: { id: `demo-${role}`, email: `${role}@lattice.demo`, full_name: name, role } })
  }
  return <div className="auth-page">
    <div className="auth-left">
      <a className="brand auth-brand" href="#home"><span className="brand-mark"><span></span><span></span><span></span></span><span>LATTICE<small>COMMUNITY INFRASTRUCTURE</small></span></a>
      <div className="auth-copy"><span className="eyebrow"><i></i> EVERY STREET HAS A STORY</span><h1>Make the road<br /><em>better for everyone.</em></h1><p>A simple way to report what needs fixing, follow the response, and make progress visible to your community.</p><div className="auth-steps"><span><b>01</b> Spot a hazard</span><span><b>02</b> Share the location</span><span><b>03</b> Follow what happens</span></div></div>
      <div className="auth-bottom">Built for communities. Designed for safer journeys.</div>
    </div>
    <div className="auth-right"><div className="auth-card">
      <span className="eyebrow muted">INTERACTIVE PROTOTYPE</span><h2>Explore LATTICE.</h2><p className="auth-subtitle">Choose a workspace to walk through the reporting and response flow.</p>
      <div className="demo-role-options">{demoRoles.map(({ role, name, detail }) => <button key={role} className="demo-role-button" onClick={() => enterDemo(role, `Demo ${name}`)}><span><strong>Continue as {name.toLowerCase()}</strong><small>{detail}</small></span><Icon name="arrow" size={16} /></button>)}</div>
      <p className="privacy-note">Demo data exists only for this browser session and resets on refresh. Database and photo storage remain draft work.</p>
    </div><div className="auth-credit">LATTICE <span>·</span> Community response platform</div></div>
  </div>
}

function OverviewPage({ user, issues, reports, openCount, resolvedCount, onReport, onBrowse }: { user: User; issues: Issue[]; reports: Report[]; openCount: number; resolvedCount: number; onReport: () => void; onBrowse: () => void }) {
  const firstName = user.full_name.split(' ')[0]
  const recent = issues.slice(0, 4)
  return <>
    <div className="page-heading"><div><span className="eyebrow muted">YOUR COMMUNITY AT A GLANCE</span><h1>Good day, {firstName}<span className="heading-period">.</span></h1><p>Here's what's happening on the roads around you.</p></div><button className="primary-button" onClick={onReport}><Icon name="plus" /> Report a hazard</button></div>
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
        <div className="panel photo-panel"><div className="form-section-heading"><span className="step-number">03</span><div><h2>Add a photo</h2><p>Preview only · image storage is draft</p></div></div>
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
        <DemoImage className="report-thumb" alt={`Reported ${prettyCategory(report.category)}`} />
        <div className="report-card-main"><div className="report-title-line"><h2>{prettyCategory(report.category)}</h2><span className={`status-pill ${report.status}`}>{prettyStatus(report.status)}</span></div><p>{report.description}</p><div className="report-meta"><span><Icon name="pin" size={14} /> {report.latitude.toFixed(4)}, {report.longitude.toFixed(4)}</span><span><Icon name="clock" size={14} /> {timeAgo(report.created_at)}</span></div>
          {report.reviewer_note && <div className="reviewer-note"><strong>Review note:</strong> {report.reviewer_note}</div>}
          {linked && <button className="text-button linked-issue" onClick={() => viewIssue(linked.id)}>Issue {linked.id.slice(0, 8)} · {prettyStatus(linked.status)} <Icon name="arrow" size={14} /></button>}
        </div>
      </article>
    })}</div> : <div className="empty-list"><span className="empty-icon"><Icon name="list" size={20} /></span><h2>{reports.length ? 'No reports in this view.' : 'Your report journey starts here.'}</h2><p>{reports.length ? 'Try another filter to see your reports.' : 'When you submit a road hazard, its review and status updates will appear on this page.'}</p></div>}
    {detail && <div className="modal-backdrop" onClick={() => setDetail(null)}><div className="detail-modal" role="dialog" aria-modal="true" aria-label="Issue history" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={() => setDetail(null)}>×</button><span className="eyebrow muted">ISSUE HISTORY</span><h2>{prettyCategory(detail.category)}</h2><p>{detail.description}</p><div className="timeline">{detail.events.map((event) => <div className="timeline-event" key={event.id}><span></span><div><strong>{event.from_status ? `${prettyStatus(event.from_status)} → ` : ''}{prettyStatus(event.to_status)}</strong><small>{new Date(event.created_at).toLocaleString()}</small>{event.note && <p>{event.note}</p>}</div></div>)}</div></div></div>}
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
      <DemoImage className="review-photo" alt={`Submitted ${prettyCategory(report.category)}`} />
      <div className="review-card-content"><div className="review-card-title"><div><span className="eyebrow muted">SUBMITTED {timeAgo(report.created_at).toUpperCase()}</span><h2>{prettyCategory(report.category)}</h2></div><span className={`severity-tag ${report.severity}`}>{report.severity === 'unspecified' ? 'Severity not set' : `${prettyCategory(report.severity)} severity`}</span></div>
        <p>{report.description}</p><div className="report-meta"><span><Icon name="pin" size={14} /> {report.latitude.toFixed(5)}, {report.longitude.toFixed(5)}</span><span>Photo checked for file type and size</span></div>
        <label className="review-note-field">Reviewer note (optional)<input value={notes[report.id] ?? ''} onChange={(event) => setNotes((previous) => ({ ...previous, [report.id]: event.target.value }))} maxLength={1000} placeholder="Add context for the reporter" /></label>
        {report.candidate_issues?.length ? <div className="duplicate-box"><div><strong>Possible existing issue nearby</strong><span>Within 50 metres · same category</span></div>{report.candidate_issues.map((issue) => <div className="candidate-row" key={issue.id}><span>{issue.report_count} reports · {prettyStatus(issue.status)}</span><button className="secondary-button small" disabled={busyId === report.id} onClick={() => void review(report, 'verify', issue.id)}>Attach to this issue</button></div>)}</div> : <div className="no-duplicate"><span className="match-check"><Icon name="check" size={13} /></span>No likely duplicate found nearby</div>}
        <div className="review-actions"><button className="primary-button small" disabled={busyId === report.id} onClick={() => void review(report, 'verify')}><Icon name="check" size={15} /> Verify report</button><button className="reject-button" disabled={busyId === report.id} onClick={() => void review(report, 'reject')}>Not approved</button></div>
      </div>
    </article>)}</div> : <div className="empty-list"><span className="empty-icon"><Icon name="check" size={20} /></span><h2>You're all caught up.</h2><p>New community reports will appear here when they are ready for review.</p></div>}
  </>
}

function AuthorityDeskPage({ issues, token, onChanged }: { issues: Issue[]; token: string; onChanged: () => void | Promise<void> }) {
  const [savingId, setSavingId] = useState('')
  const [error, setError] = useState('')
  async function update(issue: Issue, next: string) {
    setError(''); setSavingId(issue.id)
    try {
      await request<IssueDetail>(`/api/v1/issues/${issue.id}/status`, token, {
        method: 'PATCH', body: JSON.stringify({ status: next, note: `Status updated by ${next.replaceAll('_', ' ')} response workflow.` }),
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
      <p>{issue.description}</p><div className="authority-issue-bottom"><span><Icon name="pin" size={14} /> {issue.latitude.toFixed(5)}, {issue.longitude.toFixed(5)}</span><label>Update status<select value={issue.status} disabled={savingId === issue.id} onChange={(event) => void update(issue, event.target.value)}><option value="open">Open</option><option value="under_review">Under review</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option></select></label></div>
    </article>) : <div className="empty-list"><span className="empty-icon"><Icon name="check" size={20} /></span><h2>No active issues right now.</h2><p>Verified community issues will appear here for a response update.</p></div>}</div><div className="authority-map-panel"><div className="panel-heading"><div><span className="eyebrow muted">ISSUE LOCATIONS</span><h2>On the map</h2></div></div><IssueMap issues={issues} /></div></div>
  </>
}

export default App
