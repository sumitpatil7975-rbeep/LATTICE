import { FormEvent, useState } from 'react'
import { request } from '../api'
import type { AuthResponse, Session } from '../types'
import { Icon } from '../components/Icon'

interface PasswordChangePageProps {
  session: Session
  onChanged: (session: Session) => void
  onSignOut?: () => void
  onCancel?: () => void
  required?: boolean
}

export function PasswordChangePage({
  session,
  onChanged,
  onSignOut,
  onCancel,
  required = false,
}: PasswordChangePageProps) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (newPassword !== confirmPassword) {
      setError('The new passwords do not match.')
      return
    }
    setBusy(true)
    try {
      const updated = await request<AuthResponse>('/api/v1/auth/password', session.token, {
        method: 'POST',
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      })
      onChanged({ token: updated.access_token, user: updated.user })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not change your password')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="password-setup-page">
      <div className="password-setup-card">
        <a className="brand auth-brand" href="#home">
          <span className="brand-mark">
            <span></span>
            <span></span>
            <span></span>
          </span>
          <span>
            LATTICE<small>COMMUNITY INFRASTRUCTURE</small>
          </span>
        </a>
        <span className="eyebrow muted">SECURE YOUR ACCOUNT</span>
        <h1>
          {required ? 'Set a new password' : 'Change password'}
          <span className="heading-period">.</span>
        </h1>
        <p>
          {required
            ? 'Your administrator created a temporary password. Choose a private password before continuing.'
            : 'Choose a new password for your LATTICE account.'}
        </p>
        <form className="auth-form" onSubmit={(event) => void submit(event)}>
          <label>
            {required ? 'Temporary password' : 'Current password'}
            <input
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              required
            />
          </label>
          <label>
            New password
            <input
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              required
            />
          </label>
          <label>
            Confirm new password
            <input
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
            />
          </label>
          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}
          <button className="primary-button full-button" disabled={busy}>
            {busy ? 'Saving…' : 'Save new password'}
            <Icon name="arrow" />
          </button>
        </form>
        {required ? (
          <button className="reject-button" onClick={onSignOut}>
            Sign out
          </button>
        ) : (
          <button className="reject-button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </div>
  )
}
