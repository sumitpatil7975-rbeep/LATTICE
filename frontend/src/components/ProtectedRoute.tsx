import React from 'react'
import type { Role, Page } from '../types'
import { Icon } from './Icon'

interface ProtectedRouteProps {
  currentRole: Role
  allowedRoles: Role[]
  onNavigateHome: () => void
  onSwitchRole?: (role: Role) => void
  children: React.ReactNode
}

export const pagePermissions: Record<Page, Role[]> = {
  landing: ['citizen', 'reviewer', 'authority', 'ngo', 'admin'],
  overview: ['citizen', 'reviewer', 'authority', 'ngo', 'admin'],
  report: ['citizen', 'reviewer', 'authority', 'ngo', 'admin'],
  'my-reports': ['citizen', 'reviewer', 'authority', 'ngo', 'admin'],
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
  onSwitchRole,
  children,
}: ProtectedRouteProps) {
  if (!allowedRoles.includes(currentRole)) {
    const recommendedRole = allowedRoles[0]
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
        <span className="eyebrow muted">ROLE-SPECIFIC WORKSPACE</span>
        <h2 style={{ fontSize: '1.5rem', margin: '0.5rem 0' }}>Role View Restricted</h2>
        <p
          style={{
            color: '#64748b',
            fontSize: '0.95rem',
            lineHeight: 1.6,
            marginBottom: '1.5rem',
          }}
        >
          This workspace is designated for <strong>{allowedRoles.join(' or ')}</strong> roles.
          You are currently viewing as <strong>{currentRole}</strong>.
        </p>
        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
          {onSwitchRole && (
            <button
              className="primary-button"
              type="button"
              onClick={() => onSwitchRole(recommendedRole)}
            >
              Switch to {recommendedRole.toUpperCase()} View
            </button>
          )}
          <button
            className="secondary-button"
            type="button"
            onClick={onNavigateHome}
          >
            Return to Overview
          </button>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
