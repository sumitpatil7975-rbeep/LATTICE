import { Icon } from './Icon'

interface StatCardProps {
  label: string
  value: string
  note: string
  icon: string
  tone: string
}

export function StatCard({ label, value, note, icon, tone }: StatCardProps) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        <span className={`stat-icon ${tone}`}>
          <Icon name={icon} size={17} />
        </span>
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-note">
        <i
          className={`legend-dot ${
            tone === 'coral' ? 'open' : tone === 'green' ? 'verified' : 'progress'
          }`}
        ></i>
        {note}
      </div>
    </div>
  )
}
