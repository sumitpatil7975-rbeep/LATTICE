import type { Page, Role, Session } from '../types'

interface TopbarProps {
  page: Page
  pageTitle: string
  session: Session
  onRoleChange: (newRole: Role) => void
}

export function Topbar({ pageTitle, session, onRoleChange }: TopbarProps) {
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
        {/* Dynamic 1-Click Role Switcher */}
        <div
          className="role-selector-bar"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            background: '#edf2ea',
            padding: '3px 6px',
            borderRadius: '24px',
            border: '1px solid #dce5da',
          }}
        >
          <span
            style={{
              fontSize: '11px',
              fontWeight: 700,
              color: '#345241',
              padding: '0 6px',
            }}
          >
            Role:
          </span>
          {(
            [
              ['citizen', 'Citizen'],
              ['reviewer', 'Reviewer'],
              ['authority', 'Authority'],
              ['ngo', 'NGO'],
              ['admin', 'Admin'],
            ] as [Role, string][]
          ).map(([r, label]) => {
            const isSelected = session.user.role === r
            return (
              <button
                key={r}
                type="button"
                style={{
                  border: 'none',
                  background: isSelected ? '#1e4938' : 'transparent',
                  color: isSelected ? '#ffffff' : '#576a5d',
                  borderRadius: '16px',
                  padding: '4px 10px',
                  fontSize: '11px',
                  fontWeight: isSelected ? 700 : 500,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  boxShadow: isSelected ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                }}
                onClick={() => onRoleChange(r)}
              >
                {label}
              </button>
            )
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className="live-dot" style={{ background: '#22c55e' }}></span>
          <span style={{ fontSize: '11px', color: '#68776b', fontWeight: 500 }}>Live System</span>
          <div className="topbar-avatar">{avatarLetter}</div>
        </div>
      </div>
    </header>
  )
}
