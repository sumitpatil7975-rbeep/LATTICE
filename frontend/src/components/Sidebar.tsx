import type { Page, Session } from '../types'
import { Icon } from './Icon'

interface SidebarProps {
  session: Session
  page: Page
  onPageChange: (next: Page) => void
  onSignOut: () => void
  onViewLanding?: () => void
  reportCount?: number
  pendingCount?: number
  authorityCount?: number
  volunteerCount?: number
}

export function Sidebar({
  session,
  page,
  onPageChange,
  onSignOut,
  onViewLanding,
  reportCount,
  pendingCount,
  authorityCount,
  volunteerCount,
}: SidebarProps) {
  const canReview = session.user.role === 'admin' || session.user.role === 'reviewer'
  const canManageIssues = session.user.role === 'admin' || session.user.role === 'authority'
  const canVolunteer = session.user.role === 'ngo' || session.user.role === 'admin'

  const navItems: { id: Page; label: string; icon: string; count?: number }[] = [
    { id: 'overview', label: 'Overview', icon: 'grid' },
    ...(session.user.role === 'citizen' || session.user.role === 'admin'
      ? [
          { id: 'report' as Page, label: 'Report a hazard', icon: 'plus' },
          {
            id: 'my-reports' as Page,
            label: 'My reports',
            icon: 'list',
            count: reportCount || undefined,
          },
        ]
      : []),
    { id: 'password', label: 'Change password', icon: 'key' },
    ...(canReview
      ? [
          {
            id: 'review' as Page,
            label: 'Review queue',
            icon: 'check',
            count: pendingCount || undefined,
          },
        ]
      : []),
    ...(canManageIssues
      ? [
          {
            id: 'authority-desk' as Page,
            label: 'Authority desk',
            icon: 'pin',
            count: authorityCount || undefined,
          },
        ]
      : []),
    ...(canVolunteer
      ? [
          {
            id: 'volunteer' as Page,
            label: 'Community response',
            icon: 'pin',
            count: volunteerCount || undefined,
          },
        ]
      : []),
    ...(session.user.role === 'admin'
      ? [{ id: 'users' as Page, label: 'User management', icon: 'list' }]
      : []),
  ]

  return (
    <aside className="sidebar">
      <a
        className="brand"
        href="#overview"
        onClick={(event) => {
          event.preventDefault()
          onPageChange('overview')
        }}
      >
        <span className="brand-mark">
          <span></span>
          <span></span>
          <span></span>
        </span>
        <span>
          LATTICE<small>COMMUNITY INFRASTRUCTURE</small>
        </span>
      </a>

      <div className="side-label">CIVIC WORKSPACE</div>
      <nav className="side-nav" aria-label="Main navigation">
        {onViewLanding && (
          <button
            type="button"
            className="nav-link"
            style={{ color: '#2d6a4f', background: 'rgba(45, 106, 79, 0.08)', fontWeight: 600, marginBottom: '6px' }}
            onClick={onViewLanding}
          >
            <Icon name="grid" />
            <span>Public Website</span>
          </button>
        )}
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`nav-link ${page === item.id ? 'active' : ''}`}
            onClick={() => onPageChange(item.id)}
          >
            <Icon name={item.icon} />
            <span>{item.label}</span>
            {item.count ? <b>{item.count}</b> : null}
          </button>
        ))}
      </nav>

      <div className="side-footnote">
        <div className="side-spark">✳</div>
        <strong>Safer streets start with seeing.</strong>
        <span>Small reports. Visible progress. Better roads.</span>
      </div>

      <div className="profile-row">
        <div className="avatar">
          {session.user.full_name ? session.user.full_name.slice(0, 1).toUpperCase() : 'U'}
        </div>
        <div className="profile-copy">
          <strong>{session.user.full_name || 'Civic User'}</strong>
          <span>{session.user.role.replace('_', ' ')}</span>
        </div>
        <button
          className="icon-button logout-button"
          type="button"
          title="Sign out"
          onClick={onSignOut}
        >
          <Icon name="logout" />
        </button>
      </div>
    </aside>
  )
}
