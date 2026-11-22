import { useState } from 'react'
import { request, prettyCategory, prettyStatus, timeAgo } from '../api'
import type { Issue, IssueDetail, Report } from '../types'
import { AuthenticatedImage } from '../components/AuthenticatedImage'
import { Icon } from '../components/Icon'

interface MyReportsPageProps {
  reports: Report[]
  issues: Issue[]
  token: string
}

export function MyReportsPage({ reports, issues, token }: MyReportsPageProps) {
  const [filter, setFilter] = useState('all')
  const [detail, setDetail] = useState<IssueDetail | null>(null)
  const [error, setError] = useState('')

  const filtered = reports.filter((report) => filter === 'all' || report.status === filter)
  const issueById = new Map(issues.map((issue) => [issue.id, issue]))

  async function viewIssue(id: string) {
    try {
      setDetail(await request<IssueDetail>(`/api/v1/issues/${id}`, token))
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load issue details')
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow muted">YOUR COMMUNITY CONTRIBUTIONS</span>
          <h1>
            My reports<span className="heading-period">.</span>
          </h1>
          <p>Follow each report from review through resolution.</p>
        </div>
        <div className="small-stat">
          <strong>{reports.length.toString().padStart(2, '0')}</strong>
          <span>Total reports</span>
        </div>
      </div>
      <div className="list-toolbar">
        <div className="filter-tabs">
          {[
            ['all', 'All reports'],
            ['pending_review', 'In review'],
            ['verified', 'Verified'],
            ['rejected', 'Not approved'],
          ].map(([value, label]) => (
            <button
              className={filter === value ? 'selected' : ''}
              key={value}
              onClick={() => setFilter(value)}
            >
              {label}
              {value === 'all' ? <span>{reports.length}</span> : null}
            </button>
          ))}
        </div>
        <span className="list-result-count">
          {filtered.length} {filtered.length === 1 ? 'report' : 'reports'}
        </span>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      {filtered.length ? (
        <div className="report-list">
          {filtered.map((report) => {
            const linked = report.issue_id ? issueById.get(report.issue_id) : undefined
            return (
              <article className="report-card" key={report.id}>
                <AuthenticatedImage
                  className="report-thumb"
                  token={token}
                  report={report}
                  alt={`Reported ${prettyCategory(report.category)}`}
                />
                <div className="report-card-main">
                  <div className="report-title-line">
                    <h2>{prettyCategory(report.category)}</h2>
                    <span className={`status-pill ${report.status}`}>{prettyStatus(report.status)}</span>
                  </div>
                  <p>{report.description}</p>
                  <div className="report-meta">
                    <span>
                      <Icon name="pin" size={14} /> {report.latitude.toFixed(4)}, {report.longitude.toFixed(4)}
                    </span>
                    <span>
                      <Icon name="clock" size={14} /> {timeAgo(report.created_at)}
                    </span>
                  </div>
                  {report.reviewer_note && (
                    <div className="reviewer-note">
                      <strong>Review note:</strong> {report.reviewer_note}
                    </div>
                  )}
                  {report.issue_id && (
                    <button className="text-button linked-issue" onClick={() => void viewIssue(report.issue_id!)}>
                      Issue {report.issue_id.slice(0, 8)} · {linked ? prettyStatus(linked.status) : 'view issue history'}{' '}
                      <Icon name="arrow" size={14} />
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        <div className="empty-list">
          <span className="empty-icon">
            <Icon name="list" size={20} />
          </span>
          <h2>{reports.length ? 'No reports in this view.' : 'Your report journey starts here.'}</h2>
          <p>
            {reports.length
              ? 'Try another filter to see your reports.'
              : 'When you submit a road hazard, its review and status updates will appear on this page.'}
          </p>
        </div>
      )}
      {detail && (
        <div className="modal-backdrop" onClick={() => setDetail(null)}>
          <div
            className="detail-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Issue history"
            onClick={(event) => event.stopPropagation()}
          >
            <button className="modal-close" onClick={() => setDetail(null)}>
              ×
            </button>
            <span className="eyebrow muted">ISSUE HISTORY</span>
            <h2>{prettyCategory(detail.category)}</h2>
            <p>{detail.description}</p>
            <div className="timeline">
              {detail.events.map((event) => (
                <div className="timeline-event" key={event.id}>
                  <span></span>
                  <div>
                    <strong>
                      {event.from_status ? `${prettyStatus(event.from_status)} → ` : ''}
                      {prettyStatus(event.to_status)}
                    </strong>
                    <small>{new Date(event.created_at).toLocaleString()}</small>
                    {event.note && <p>{event.note}</p>}
                  </div>
                </div>
              ))}
            </div>
            {detail.repair_evidence.length > 0 && (
              <div className="repair-evidence-gallery">
                <h3>Repair photos</h3>
                {detail.repair_evidence.map((evidence) => (
                  <figure key={evidence.id}>
                    <img src={evidence.image_url} alt={`${evidence.kind} road repair`} />
                    <figcaption>
                      <strong>{evidence.kind === 'before' ? 'Before repair' : 'After repair'}</strong>
                      {evidence.note && <span>{evidence.note}</span>}
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
