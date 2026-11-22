import { useState } from 'react'
import { request, prettyCategory, prettyStatus, timeAgo } from '../api'
import type { Issue, IssueDetail } from '../types'
import { allowedStatusChanges } from '../types'
import { RepairEvidenceUpload } from '../components/RepairEvidenceUpload'
import { CommunityActivityFeed } from '../components/CommunityActivityFeed'
import { MapView } from '../components/MapView'
import { Icon } from '../components/Icon'

interface AuthorityDeskPageProps {
  issues: Issue[]
  token: string
  onChanged: () => void | Promise<void>
}

export function AuthorityDeskPage({ issues, token, onChanged }: AuthorityDeskPageProps) {
  const [savingId, setSavingId] = useState('')
  const [error, setError] = useState('')

  async function update(issue: Issue, next: string) {
    setError('')
    setSavingId(issue.id)
    try {
      await request<IssueDetail>(`/api/v1/issues/${issue.id}/status`, token, {
        method: 'PATCH',
        body: JSON.stringify({
          status: next,
          note: `Status updated by ${next.replace(/_/g, ' ')} response workflow.`,
        }),
      })
      await onChanged()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update issue status')
    } finally {
      setSavingId('')
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow muted">VERIFIED COMMUNITY ISSUES</span>
          <h1>
            Authority desk<span className="heading-period">.</span>
          </h1>
          <p>Update the response status so reporters can see what is happening.</p>
        </div>
        <div className="small-stat">
          <strong>{issues.length.toString().padStart(2, '0')}</strong>
          <span>Open issues</span>
        </div>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      <div className="authority-desk-layout">
        <div className="authority-issue-list">
          {issues.length ? (
            issues.map((issue) => (
              <article className="authority-issue" key={issue.id}>
                <div className="authority-issue-top">
                  <span className={`activity-icon ${issue.status}`}>
                    <Icon name="pin" size={16} />
                  </span>
                  <div>
                    <strong>{prettyCategory(issue.category)}</strong>
                    <span>
                      {issue.report_count} {issue.report_count === 1 ? 'community report' : 'community reports'} ·{' '}
                      {timeAgo(issue.created_at)}
                    </span>
                  </div>
                  <span className={`status-pill ${issue.status}`}>{prettyStatus(issue.status)}</span>
                </div>
                <p>{issue.description}</p>
                <div className="authority-issue-bottom">
                  <span>
                    <Icon name="pin" size={14} /> {issue.latitude.toFixed(5)}, {issue.longitude.toFixed(5)}
                  </span>
                  <label>
                    Update status
                    <select
                      value={issue.status}
                      disabled={savingId === issue.id}
                      onChange={(event) => void update(issue, event.target.value)}
                    >
                      <option value={issue.status}>{prettyStatus(issue.status)}</option>
                      {(allowedStatusChanges[issue.status] ?? []).map((status) => (
                        <option
                          key={status}
                          value={status}
                          disabled={status === 'resolved' && !issue.after_repair_proof}
                        >
                          {prettyStatus(status)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="repair-evidence-controls">
                  <div>
                    <strong>Repair evidence</strong>
                    <span>
                      {issue.after_repair_proof
                        ? 'After photo uploaded; this issue can be marked resolved.'
                        : 'Add an after photo before marking the issue resolved.'}
                    </span>
                  </div>
                  <RepairEvidenceUpload issueId={issue.id} kind="before" token={token} onUploaded={onChanged} />
                  <RepairEvidenceUpload issueId={issue.id} kind="after" token={token} onUploaded={onChanged} />
                </div>
                {issue.volunteer_assigned && <CommunityActivityFeed issueId={issue.id} token={token} />}
              </article>
            ))
          ) : (
            <div className="empty-list">
              <span className="empty-icon">
                <Icon name="check" size={20} />
              </span>
              <h2>No active issues right now.</h2>
              <p>Verified community issues will appear here for a response update.</p>
            </div>
          )}
        </div>
        <div className="authority-map-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow muted">ISSUE LOCATIONS</span>
              <h2>On the map</h2>
            </div>
          </div>
          <MapView issues={issues} />
        </div>
      </div>
    </>
  )
}
