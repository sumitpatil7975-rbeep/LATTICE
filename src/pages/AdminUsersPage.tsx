import { FormEvent, useEffect, useState } from 'react'
import { request } from '../api'
import type { User } from '../types'
import { Icon } from '../components/Icon'

interface AdminUsersPageProps {
  token: string
}

export function AdminUsersPage({ token }: AdminUsersPageProps) {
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
          <span className="eyebrow muted">ACCOUNT ACCESS</span>
          <h1>
            User management<span className="heading-period">.</span>
          </h1>
          <p>Create accounts for reviewers, authorities, and other administrators.</p>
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
