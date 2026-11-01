import React from 'react'
import type { Role, Page } from '../types'
import { Icon } from './Icon'

interface ProtectedRouteProps {
  currentRole: Role
  allowedRoles: Role[]
  onNavigateHome: () => void
  children: React.ReactNode
}

export const pagePermissions: Record<Page, Role[]> = {
  overview: ['citizen', 'reviewer', 'authority', 'ngo', 'admin'],
  report: ['citizen', 'admin'],
  'my-reports': ['citizen', 'admin'],
  review: ['reviewer', 'admin'],
  'authority-desk': ['authority', 'admin'],
  volunteer: ['ngo', 'admin'],
  users: ['admin'],
  password: ['citizen', 'reviewer', 'authority', 'ngo', 'admin'],
}

export function ProtectedRoute({
  currentRole,
  allowedRoles,
  onNavigateHome,
  children,
}: ProtectedRouteProps) {
  if (!allowedRoles.includes(currentRole)) {
    return (
      <div
        className="panel"
        style={{
          padding: '3.5rem 2rem',
          textAlign: 'center',
          maxWidth: '600px',
          margin: '2rem auto',
        }}
      >
        <div
          style={{
            width: '52px',
            height: '52px',
            borderRadius: '50%',
            background: '#fee2e2',
            color: '#b91c1c',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 1.25rem',
          }}
        >
          <Icon name="key" size={26} />
        </div>
        <span className="eyebrow muted">PROTECTED CIVIC WORKSPACE</span>
        <h2 style={{ fontSize: '1.5rem', margin: '0.5rem 0' }}>Access Restricted</h2>
        <p
          style={{
            color: '#64748b',
            fontSize: '0.95rem',
            lineHeight: '1.6',
            marginBottom: '1.5rem',
          }}
        >
          Your account role (<strong>{currentRole}</strong>) does not have authorization to view
          this section. Please contact your administrator if you require elevated permissions.
        </p>
        <button className="primary-button small" type="button" onClick={onNavigateHome}>
          Return to Overview <Icon name="arrow" size={14} />
        </button>
      </div>
    )
  }

  return <>{children}</>
}
