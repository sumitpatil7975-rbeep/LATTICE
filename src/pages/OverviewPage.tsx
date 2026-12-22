import type { Issue, Report, User } from '../types'
import { prettyCategory, prettyStatus, timeAgo } from '../api'
import { StatCard } from '../components/StatCard'
import { IssueMap } from '../components/MapView'
import { Icon } from '../components/Icon'

interface OverviewPageProps {
  user: User
  issues: Issue[]
  reports: Report[]
  adminReports: Report[]
  openCount: number
  resolvedCount: number
  canReport: boolean
  onReport: () => void
  onBrowse: () => void
}

function AdminReportProgress({ reports }: { reports: Report[] }) {
  const total = reports.length
  const completed = reports.filter((report) => report.status === 'verified').length
  const waiting = reports.filter((report) => report.status === 'pending_review').length
  const notApproved = reports.filter((report) => report.status === 'rejected').length
  const other = Math.max(0, total - completed - waiting - notApproved)
  const segments = [
    { label: 'Verified', value: completed, color: '#4d7959' },
    { label: 'Awaiting review', value: waiting, color: '#cb9a4c' },
    { label: 'Not approved', value: notApproved, color: '#bd6b5b' },
    { label: 'Other', value: other, color: '#9ba69c' },
  ]

  return (
    <section className="panel admin-report-progress" aria-labelledby="admin-report-progress-title">
      <div className="panel-heading">
        <div>
          <span className="eyebrow muted">REPORT OPERATIONS</span>
          <h2 id="admin-report-progress-title">Progress across reports</h2>
          <p>Track verified reports and reports still waiting for review.</p>
        </div>
        <div className="small-stat">
          <strong>{total.toString().padStart(2, '0')}</strong>
          <span>Total reports</span>
        </div>
      </div>
      <div
        role="img"
        aria-label={`${completed} verified, ${waiting} awaiting review, ${notApproved} not approved, out of ${total} reports`}
        style={{ display: 'flex', height: 14, borderRadius: 20, overflow: 'hidden', background: '#edf0eb', margin: '20px 0 16px' }}
      >
        {segments.map((segment) => (
          <span
            key={segment.label}
            style={{ width: total ? `${(segment.value / total) * 100}%` : '0%', background: segment.color, transition: 'width 180ms ease' }}
          />
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))', gap: 12 }}>
        {segments.slice(0, 3).map((segment) => (
          <div key={segment.label} style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#738076', fontSize: 11 }}>
            <i aria-hidden="true" style={{ width: 9, height: 9, borderRadius: '50%', background: segment.color, flex: 'none' }} />
            <span>{segment.label}</span>
            <strong style={{ marginLeft: 'auto', color: '#334439', fontSize: 16 }}>{segment.value}</strong>
          </div>
        ))}
      </div>
      {!total && <p style={{ margin: '14px 0 0', color: '#89948b', fontSize: 11 }}>No reports have been submitted yet.</p>}
    </section>
  )
}

function ActivityItem({ issue }: { issue: Issue }) {
  return (
    <div className="activity-item">
      <span className={`activity-icon ${issue.status}`}>
        <Icon name={issue.status === 'resolved' ? 'check' : 'pin'} size={16} />
      </span>
      <div className="activity-copy">
        <div className="activity-title-row">
          <strong>{prettyCategory(issue.category)}</strong>
          <span className={`status-pill ${issue.status}`}>
            {prettyStatus(issue.status)}
          </span>
        </div>
        <p>{issue.description}</p>
        <span className="activity-meta">
          {issue.report_count} {issue.report_count === 1 ? 'report' : 'reports'} <i>·</i>{' '}
          {timeAgo(issue.updated_at)}
        </span>
      </div>
    </div>
  )
}

export function OverviewPage({
  user,
  issues,
  reports,
  adminReports,
  openCount,
  resolvedCount,
  canReport,
  onReport,
  onBrowse,
}: OverviewPageProps) {
  const firstName = user.full_name ? user.full_name.split(' ')[0] : 'Citizen'
  const recent = issues.slice(0, 4)

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow muted">YOUR COMMUNITY AT A GLANCE</span>
          <h1>
            Good day, {firstName}
            <span className="heading-period">.</span>
          </h1>
          <p>Here's real-time visibility into road hazards around your community.</p>
        </div>
        {canReport && (
          <button className="primary-button" type="button" onClick={onReport}>
            <Icon name="plus" /> Report a hazard
          </button>
        )}
      </div>

      {user.role === 'admin' && <AdminReportProgress reports={adminReports} />}

      <section className="stat-grid" aria-label="Community report summary">
        <StatCard
          label="Active road issues"
          value={String(openCount).padStart(2, '0')}
          note="Verified and awaiting action"
          icon="pin"
          tone="coral"
        />
        <StatCard
          label="Your contributions"
          value={String(reports.length).padStart(2, '0')}
          note="Reports you've submitted"
          icon="list"
          tone="green"
        />
        <StatCard
          label="Verified reports"
          value={String(resolvedCount).padStart(2, '0')}
          note="Added to the public map"
          icon="check"
          tone="sand"
        />
      </section>

      <section className="dashboard-grid">
        <div className="panel map-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow muted">LIVE HAZARD MAP</span>
              <h2>Roads near your community</h2>
            </div>
            <button className="text-button" type="button" onClick={onBrowse}>
              Explore issues <Icon name="arrow" size={15} />
            </button>
          </div>
          <IssueMap issues={issues} />
          <div className="map-footer">
            <span>
              <i className="legend-dot open"></i> Open
            </span>
            <span>
              <i className="legend-dot progress"></i> In progress
            </span>
            <span>
              <i className="legend-dot verified"></i> Resolved
            </span>
            <span className="map-provider">Map data © OpenStreetMap</span>
          </div>
        </div>

        <div className="panel activity-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow muted">LATEST COMMUNITY ACTIVITY</span>
              <h2>Recent hazard actions</h2>
            </div>
            <button
              className="round-arrow"
              type="button"
              onClick={onBrowse}
              aria-label="View all reports"
            >
              <Icon name="arrow" size={16} />
            </button>
          </div>
          {recent.length ? (
            <div className="activity-list">
              {recent.map((issue) => (
                <ActivityItem key={issue.id} issue={issue} />
              ))}
            </div>
          ) : (
            <div className="empty-activity">
              <span className="empty-icon">
                <Icon name="pin" size={20} />
              </span>
              <strong>A clear road is a good start.</strong>
              <p>Verified road issues will appear here as the community reports them.</p>
              <button className="text-button" type="button" onClick={onReport}>
                Submit the first report <Icon name="arrow" size={15} />
              </button>
            </div>
          )}
        </div>
      </section>

      <div className="bottom-note">
        <span className="note-mark">✳</span>
        <span>
          <strong>Every report helps build a clearer picture.</strong> Reports are reviewed and
          spatially clustered before dispatching to maintenance authorities.
        </span>
        <button type="button" onClick={onBrowse}>
          See your reports <Icon name="arrow" size={15} />
        </button>
      </div>
    </>
  )
}
