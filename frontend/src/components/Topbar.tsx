import type { Page, Session } from '../types'

interface TopbarProps {
  page: Page
  pageTitle: string
  session: Session
}

export function Topbar({ pageTitle, session }: TopbarProps) {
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
      <div className="topbar-right">
        <span className="live-dot" style={{ background: '#22c55e' }}></span>
        <span>Connected · Changes synchronized</span>
        <div className="topbar-avatar">{avatarLetter}</div>
      </div>
    </header>
  )
}
