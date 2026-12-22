import { FormEvent, useEffect, useState } from 'react'
import { request } from '../api'
import type { Report, User } from '../types'
import { Icon } from '../components/Icon'

interface AdminUsersPageProps {
  token: string
  reports: Report[]
}

function ReportStatusChart({ reports }: { reports: Report[] }) {
  const total = reports.length
  const slices = [
    { label: 'Verified / done', count: reports.filter((report) => report.status === 'verified').length, color: '#4389ec' },
    { label: 'Awaiting review', count: reports.filter((report) => report.status === 'pending_review').length, color: '#ff760d' },
    { label: 'Not approved', count: reports.filter((report) => report.status === 'rejected').length, color: '#e84336' },
    { label: 'Other status', count: reports.filter((report) => !['verified', 'pending_review', 'rejected'].includes(report.status)).length, color: '#48bbc5' },
  ]

  let angle = -90
  const wedges = slices.filter((slice) => slice.count > 0).map((slice) => {
    const start = angle
    angle += (slice.count / total) * 360
    const end = angle
    const toPoint = (degrees: number) => {
      const radians = (degrees * Math.PI) / 180
      return [100 + 82 * Math.cos(radians), 100 + 82 * Math.sin(radians)]
    }
    const [startX, startY] = toPoint(start)
    const [endX, endY] = toPoint(end)
    const path = slice.count === total
      ? ''
      : `M 100 100 L ${startX} ${startY} A 82 82 0 ${end - start > 180 ? 1 : 0} 1 ${endX} ${endY} Z`
    return { ...slice, path }
  })

  return (
    <section className="panel admin-report-chart" aria-labelledby="admin-report-chart-title">
      <div className="panel-heading">
        <div>
          <span className="eyebrow muted">REPORT PROGRESS</span>
          <h2 id="admin-report-chart-title">Completed and to do</h2>
          <p>All submitted reports grouped by their current review status.</p>
        </div>
        <div className="small-stat">
          <strong>{total.toString().padStart(2, '0')}</strong>
          <span>Total reports</span>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', alignItems: 'center', gap: 20, marginTop: 16 }}>
        <svg viewBox="0 0 200 200" role="img" aria-labelledby="admin-report-chart-title admin-report-chart-description" style={{ display: 'block', width: 'min(100%, 250px)', margin: '0 auto' }}>
          <desc id="admin-report-chart-description">{slices.map((slice) => `${slice.label}: ${slice.count}`).join('. ')}</desc>
          {total === 0 ? (
            <circle cx="100" cy="100" r="82" fill="#e6eae5" />
          ) : wedges.map((wedge) => wedge.path ? (
            <path key={wedge.label} d={wedge.path} fill={wedge.color} />
          ) : (
            <circle key={wedge.label} cx="100" cy="100" r="82" fill={wedge.color} />
          ))}
        </svg>
        <div style={{ display: 'grid', gap: 14 }}>
          {slices.map((slice) => (
            <div key={slice.label} style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#68766c', fontSize: 12 }}>
              <i aria-hidden="true" style={{ width: 11, height: 11, borderRadius: 3, background: slice.color, flex: 'none' }} />
              <span>{slice.label}</span>
              <strong style={{ marginLeft: 'auto', color: '#273d30', fontSize: 18 }}>{slice.count}</strong>
            </div>
          ))}
          {!total && <p style={{ color: '#879289', fontSize: 11, margin: 0 }}>No reports have been submitted yet.</p>}
        </div>
      </div>
    </section>
  )
}

export function AdminUsersPage({ token, reports }: AdminUsersPageProps) {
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

  useEffect(() => {
    void loadUsers().catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not load accounts'))
  }, [token])

  async function create(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await request<User>('/api/v1/admin/users', token, {
        method: 'POST',
        body: JSON.stringify({ full_name: fullName, email, password, role }),
      })
      setCreatedCredentials({ email, password })
      setFullName('')
      setEmail('')
      setPassword('')
      await loadUsers()
      setNotice(
        'Account created. Share these temporary credentials privately; the user must change the password at first sign-in.'
      )
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create account')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow muted">ADMINISTRATION</span>
          <h1>
            Admin portal<span className="heading-period">.</span>
          </h1>
          <p>Track report progress and manage staff access.</p>
        </div>
        <div className="small-stat">
          <strong>{users.length.toString().padStart(2, '0')}</strong>
          <span>Accounts</span>
        </div>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      {notice && <div className="alert success-alert" role="status">{notice}</div>}
      {createdCredentials && (
        <div className="credential-note" role="status">
          <div>
            <strong>Temporary credentials for {createdCredentials.email}</strong>
            <p>Shown only in this admin session. Give them to the account owner through a private channel.</p>
            <span>
              Password <code>{createdCredentials.password}</code>
            </span>
          </div>
          <button className="text-button" onClick={() => setCreatedCredentials(null)}>
            Hide credentials
          </button>
        </div>
      )}
      <ReportStatusChart reports={reports} />
      <div className="user-management-grid">
        <form className="panel staff-form" onSubmit={(event) => void create(event)}>
          <div className="form-section-heading">
            <span className="step-number">+</span>
            <div>
              <h2>Create staff account</h2>
              <p>Staff roles are assigned by an administrator.</p>
            </div>
          </div>
          <label className="field-label">
            Full name
            <input
              autoComplete="name"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              minLength={2}
              maxLength={120}
              required
            />
          </label>
          <label className="field-label">
            Email address
            <input
              type="email"
              autoComplete="off"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              maxLength={320}
              required
            />
          </label>
          <label className="field-label">
            Account type
            <select value={role} onChange={(event) => setRole(event.target.value as typeof role)}>
              <option value="reviewer">Reviewer</option>
              <option value="authority">Authority</option>
              <option value="ngo">NGO / Volunteer</option>
              <option value="admin">Administrator</option>
            </select>
          </label>
          <label className="field-label">
            Temporary password
            <input
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            <small>At least 12 characters. The account owner will change it at first sign-in.</small>
          </label>
          <button className="primary-button full-button" disabled={busy}>
            {busy ? 'Creating…' : 'Create account'}
            <Icon name="arrow" />
          </button>
        </form>
        <section className="panel user-list-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow muted">LATTICE ACCOUNTS</span>
              <h2>Registered users</h2>
            </div>
            <button
              className="text-button"
              onClick={() =>
                void loadUsers().catch((cause) =>
                  setError(cause instanceof Error ? cause.message : 'Could not refresh accounts')
                )
              }
            >
              Refresh <Icon name="arrow" size={15} />
            </button>
          </div>
          {users.length ? (
            <div className="user-list">
              {users.map((user) => (
                <div className="user-row" key={user.id}>
                  <span className="avatar">{user.full_name.slice(0, 1).toUpperCase()}</span>
                  <div>
                    <strong>{user.full_name}</strong>
                    <small>{user.email}</small>
                  </div>
                  <span className={`status-pill ${user.role}`}>{user.role.replace('_', ' ')}</span>
                  {user.must_change_password && (
                    <small className="password-status">Temporary password active</small>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-list">
              <h2>No accounts yet</h2>
              <p>Create the first staff account after administrator setup.</p>
            </div>
          )}
        </section>
      </div>
    </>
  )
}
