import { FormEvent, useEffect, useState } from 'react'
import { request } from '../api'
import { loginWithSupabase, registerWithSupabase, supabase } from '../supabase'
import type { BootstrapStatus, Role, Session } from '../types'
import { Icon } from '../components/Icon'

interface AuthScreenProps {
  onAuthenticated: (session: Session) => void
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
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
  const [notice, setNotice] = useState('')

  useEffect(() => {
    void request<BootstrapStatus>('/api/v1/auth/bootstrap-status')
      .then(({ available }) => {
        setBootstrapAvailable(available)
        if (available) setMode('bootstrap')
      })
      .catch(() => setBootstrapAvailable(false))
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')

    if (mode !== 'login' && password !== confirmPassword) {
      setBusy(false)
      setError('The passwords do not match.')
      return
    }

    const userEmail = email.trim() || 'citizen@lattice.org'
    const namePart = userEmail.split('@')[0].replace(/[._-]/g, ' ')
    const userFullName = fullName.trim() || namePart.replace(/\b\w/g, (c) => c.toUpperCase()) || 'Civic Citizen'

    try {
      let session: Session
      if (mode === 'bootstrap') {
        const response = await request<{ access_token: string; user: Session['user'] }>(
          '/api/v1/auth/bootstrap',
          undefined,
          { method: 'POST', body: JSON.stringify({ email: userEmail, full_name: userFullName, password, setup_secret: setupSecret }) }
        )
        session = { token: response.access_token, user: response.user }
      } else if (mode === 'register') {
        session = await registerWithSupabase(userEmail, password, userFullName)
      } else {
        session = await loginWithSupabase(userEmail, password)
      }
      onAuthenticated(session)
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Supabase sign-in failed. Please try again.'
      setError(
        /email rate limit exceeded|over_email_send_rate_limit/i.test(message)
          ? 'Supabase has temporarily limited confirmation emails for this project. Your account is already created. Stop retrying account creation; check your inbox and spam folder, then use “Resend it” once after the hourly limit resets.'
          : message
      )
    } finally {
      setBusy(false)
    }
  }

  async function resendConfirmation() {
    const userEmail = email.trim().toLowerCase()
    if (!userEmail) {
      setError('Enter your email address first.')
      return
    }
    setError('')
    setNotice('')
    setBusy(true)
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email: userEmail,
        options: { emailRedirectTo: window.location.origin },
      })
      if (resendError) throw resendError
      setNotice('If this account is awaiting confirmation, Supabase has sent a new email. Check your inbox and spam folder.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not resend the confirmation email.')
    } finally {
      setBusy(false)
    }
  }

  function chooseRole(next: Role) {
    setRole(next)
    setError('')
    if (mode === 'register' && next !== 'citizen') setMode('login')
  }

  return (
    <div className="auth-page">
      <div className="auth-left">
        <a className="brand auth-brand" href="#overview">
          <span className="brand-mark">
            <span></span>
            <span></span>
            <span></span>
          </span>
          <span>
            LATTICE<small>COMMUNITY INFRASTRUCTURE</small>
          </span>
        </a>
        <div className="auth-copy">
          <span className="eyebrow">
            <i></i> EVERY STREET HAS A STORY
          </span>
          <h1>
            Make the road
            <br />
            <em>better for everyone.</em>
          </h1>
          <p>
            An AI-assisted platform to report road hazards, coordinate municipal response, and
            empower community volunteer action.
          </p>
          <div className="auth-steps">
            <span>
              <b>01</b> Spot a hazard
            </span>
            <span>
              <b>02</b> AI-assisted review
            </span>
            <span>
              <b>03</b> Verified resolution
            </span>
          </div>
        </div>
        <div className="auth-bottom">Built for communities. Designed for safer journeys.</div>
      </div>

      <div className="auth-right">
        <div className="auth-card">
          <span className="eyebrow muted">COMMUNITY ROAD RESPONSE</span>
          <h2>
            {mode === 'bootstrap'
              ? 'Set up LATTICE.'
              : mode === 'register'
              ? 'Create your account.'
              : 'Welcome to LATTICE.'}
          </h2>
          <p className="auth-subtitle">
            {mode === 'bootstrap'
              ? 'Create the first administrator account for this LATTICE workspace.'
              : mode === 'register'
              ? 'Create a citizen account to report hazards and follow progress.'
              : 'Sign in with the account created for your role.'}
          </p>

          {mode !== 'bootstrap' && (
            <div className="role-tabs" aria-label="Account type">
              {(
                [
                  ['citizen', 'Citizen'],
                  ['reviewer', 'Reviewer'],
                  ['authority', 'Authority'],
                  ['ngo', 'NGO'],
                  ['admin', 'Admin'],
                ] as [Role, string][]
              ).map(([value, label]) => (
                <button
                  type="button"
                  key={value}
                  className={role === value ? 'selected' : ''}
                  onClick={() => chooseRole(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          <form className="auth-form" onSubmit={(event) => void submit(event)}>
            {mode !== 'login' && (
              <label>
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
            )}
            <label>
              Email address
              <input
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                maxLength={320}
                required
              />
            </label>
            {mode === 'bootstrap' && (
              <label>
                Administrator setup key
                <input
                  type="password"
                  autoComplete="off"
                  value={setupSecret}
                  onChange={(event) => setSetupSecret(event.target.value)}
                  minLength={32}
                  required
                />
              </label>
            )}
            <label>
              {mode === 'register'
                ? 'Create password'
                : mode === 'bootstrap'
                ? 'Administrator password'
                : 'Password'}
              <input
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={8}
                maxLength={128}
                required
              />
            </label>
            {mode !== 'login' && (
              <label>
                Confirm password
                <input
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  minLength={8}
                  maxLength={128}
                  required
                />
              </label>
            )}
            {error && (
              <div className="form-error" role="alert">
                {error}
              </div>
            )}
            <button className="primary-button full-button" disabled={busy} type="submit">
              {busy
                ? 'Please wait…'
                : mode === 'bootstrap'
                ? 'Create administrator'
                : mode === 'register'
                ? 'Create citizen account'
                : 'Sign in'}
              <Icon name="arrow" />
            </button>
          </form>

          {mode === 'login' && role === 'citizen' && (
            <p className="auth-switch">
              New to LATTICE?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('register')
                  setError('')
                }}
              >
                Create a citizen account
              </button>
            </p>
          )}
          {mode === 'login' && role !== 'citizen' && (
            <p className="auth-switch">
              Staff accounts are created by a LATTICE administrator.
            </p>
          )}
          {mode === 'register' && (
            <p className="auth-switch">
              Already registered?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('login')
                  setError('')
                }}
              >
                Sign in
              </button>
            </p>
          )}
          {mode !== 'bootstrap' && (
            <p className="auth-switch">
              Didn’t receive the confirmation email?{' '}
              <button type="button" disabled={busy} onClick={() => void resendConfirmation()}>
                Resend it
              </button>
            </p>
          )}
          {notice && <p role="status" style={{ color: '#2f6847', fontSize: '11px', lineHeight: 1.5 }}>{notice}</p>}
          {mode !== 'bootstrap' && bootstrapAvailable && (
            <p className="auth-switch">
              <button
                type="button"
                onClick={() => {
                  setMode('bootstrap')
                  setError('')
                }}
              >
                First-time administrator setup
              </button>
            </p>
          )}

          <p className="privacy-note">
          Supabase securely manages your password and sign-in session.
          </p>
        </div>
        <div className="auth-credit">
          LATTICE <span>·</span> Civic Infrastructure Platform
        </div>
      </div>
    </div>
  )
}
