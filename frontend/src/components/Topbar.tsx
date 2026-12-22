import type { Page, Session } from '../types'

interface TopbarProps {
  page: Page
  pageTitle: string
  session: Session
  onSignOut: () => void
}

export function Topbar({ pageTitle, session, onSignOut }: TopbarProps) {
  const avatarLetter = session.user.full_name
    ? session.user.full_name.slice(0, 1).toUpperCase()
    : 'U'

  return (
    <header className="topbar">
      <div className="breadcrumb">
        <span>LATTICE</span>
        <span className="crumb-divider">/</span>
        <strong>{pageTitle}</strong>
      </div>
      <div className="topbar-right" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '11px', color: '#68776b', fontWeight: 600 }}>{session.user.role}</span>
          <div className="topbar-avatar">{avatarLetter}</div>
        </div>
        <button type="button" className="secondary-button small" onClick={onSignOut}>
          Sign out
        </button>
      </div>
    </header>
  )
}
