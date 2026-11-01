import { useState } from 'react'
import { request, prettyCategory, prettyStatus, timeAgo } from '../api'
import type { Report } from '../types'
import { AuthenticatedImage } from '../components/AuthenticatedImage'
import { Icon } from '../components/Icon'

interface ReviewPageProps {
  reports: Report[]
  token: string
  onReviewed: (message: string) => void | Promise<void>
}

export function ReviewPage({ reports, token, onReviewed }: ReviewPageProps) {
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [notes, setNotes] = useState<Record<string, string>>({})

  async function review(report: Report, decision: 'verify' | 'reject', duplicate?: string) {
    setError('')
    setBusyId(report.id)
    try {
      await request<Report>(`/api/v1/reports/${report.id}/review`, token, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          note: notes[report.id]?.trim() || null,
          duplicate_of_issue_id: duplicate ?? null,
        }),
      })
      await onReviewed(
        decision === 'verify'
          ? duplicate
            ? 'Report attached to the existing issue.'
            : 'Report verified and added to the public issue map.'
          : 'Report marked as not approved.'
      )
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not review this report')
    } finally {
      setBusyId('')
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow muted">COMMUNITY MODERATION</span>
          <h1>
            Review queue<span className="heading-period">.</span>
          </h1>
          <p>Check the submitted photo and details before adding an issue to the public map.</p>
        </div>
        <div className="small-stat">
          <strong>{reports.length.toString().padStart(2, '0')}</strong>
          <span>Awaiting review</span>
        </div>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      {reports.length ? (
        <div className="review-list">
          {reports.map((report) => (
            <article className="review-card" key={report.id}>
              <AuthenticatedImage
                className="review-photo"
                token={token}
                report={report}
                alt={`Submitted ${prettyCategory(report.category)}`}
              />
              <div className="review-card-content">
                <div className="review-card-title">
                  <div>
                    <span className="eyebrow muted">SUBMITTED {timeAgo(report.created_at).toUpperCase()}</span>
                    <h2>{prettyCategory(report.category)}</h2>
                  </div>
                  <span className={`severity-tag ${report.severity}`}>
                    {report.severity === 'unspecified' ? 'Severity not set' : `${prettyCategory(report.severity)} severity`}
                  </span>
                </div>
                <p>{report.description}</p>
                <div className="report-meta">
                  <span>
                    <Icon name="pin" size={14} /> {report.latitude.toFixed(5)}, {report.longitude.toFixed(5)}
                  </span>
                  <span>Photo checked for file type and size</span>
                </div>
                {report.ai_analysis && (
                  <div className={`ai-suggestion ${report.ai_analysis.status}`}>
                    <strong>
                      {report.ai_analysis.status === 'complete'
                        ? 'AI-assisted first look'
                        : report.ai_analysis.status === 'no_detection'
                        ? 'AI found no clear damage'
                        : 'AI analysis unavailable'}
                    </strong>
                    {report.ai_analysis.status === 'complete' && (
                      <span>
                        {prettyCategory(report.ai_analysis.suggested_category ?? 'other')} ·{' '}
                        {prettyCategory(report.ai_analysis.suggested_severity ?? 'unspecified')} initial severity ·{' '}
                        {Math.round((report.ai_analysis.confidence ?? 0) * 100)}% model confidence ·{' '}
                        {report.ai_analysis.detections} detection{report.ai_analysis.detections === 1 ? '' : 's'}
                      </span>
                    )}
                    <small>{report.ai_analysis.note}</small>
                  </div>
                )}
                <label className="review-note-field">
                  Reviewer note (optional)
                  <input
                    value={notes[report.id] ?? ''}
                    onChange={(event) =>
                      setNotes((previous) => ({ ...previous, [report.id]: event.target.value }))
                    }
                    maxLength={1000}
                    placeholder="Add context for the reporter"
                  />
                </label>
                {report.candidate_issues?.length ? (
                  <div className="duplicate-box">
                    <div>
                      <strong>Possible existing issue nearby</strong>
                      <span>Within 50 metres · same category</span>
                    </div>
                    {report.candidate_issues.map((issue) => (
                      <div className="candidate-row" key={issue.id}>
                        <span>
                          {issue.report_count} reports · {prettyStatus(issue.status)}
                        </span>
                        <button
                          className="secondary-button small"
                          disabled={busyId === report.id}
                          onClick={() => void review(report, 'verify', issue.id)}
                        >
                          Attach to this issue
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="no-duplicate">
                    <span className="match-check">
                      <Icon name="check" size={13} />
                    </span>
                    No likely duplicate found nearby
                  </div>
                )}
                <div className="review-actions">
                  <button
                    className="primary-button small"
                    disabled={busyId === report.id}
                    onClick={() => void review(report, 'verify')}
                  >
                    <Icon name="check" size={15} /> Verify report
                  </button>
                  <button
                    className="reject-button"
                    disabled={busyId === report.id}
                    onClick={() => void review(report, 'reject')}
                  >
                    Not approved
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-list">
          <span className="empty-icon">
            <Icon name="check" size={20} />
          </span>
          <h2>You're all caught up.</h2>
          <p>New community reports will appear here when they are ready for review.</p>
        </div>
      )}
    </>
  )
}
