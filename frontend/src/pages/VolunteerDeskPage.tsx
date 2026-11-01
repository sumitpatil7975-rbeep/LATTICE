import { useState } from 'react'
import { request, prettyCategory, prettyStatus, timeAgo } from '../api'
import type { Issue } from '../types'
import { CommunityActivityFeed } from '../components/CommunityActivityFeed'
import { Icon } from '../components/Icon'

interface VolunteerDeskPageProps {
  issues: Issue[]
  token: string
  onChanged: () => void | Promise<void>
}

export function VolunteerDeskPage({ issues, token, onChanged }: VolunteerDeskPageProps) {
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function claim(issue: Issue) {
    setError('')
    setNotice('')
    setBusyId(issue.id)
    try {
      await request<Issue>(`/api/v1/issues/${issue.id}/volunteer`, token, { method: 'POST' })
      setNotice('Your organization is now supporting this issue.')
      await onChanged()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not take this issue')
    } finally {
      setBusyId('')
    }
  }

  async function addActivity(issue: Issue, action: 'update' | 'escalate') {
    setError('')
    setNotice('')
    setBusyId(issue.id)
    try {
      await request(`/api/v1/issues/${issue.id}/societal-activity`, token, {
        method: 'POST',
        body: JSON.stringify({ action, note: notes[issue.id]?.trim() }),
      })
      setNotes((previous) => ({ ...previous, [issue.id]: '' }))
      setNotice(action === 'escalate' ? 'Your escalation was recorded.' : 'Your community activity was recorded.')
      await onChanged()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not record this update')
    } finally {
      setBusyId('')
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow muted">NGO & VOLUNTEER RESPONSE</span>
          <h1>
            Community response<span className="heading-period">.</span>
          </h1>
          <p>Support an unresolved issue, record your work, or escalate a hazard that still needs attention.</p>
        </div>
        <div className="small-stat">
          <strong>{issues.length.toString().padStart(2, '0')}</strong>
          <span>Unresolved issues</span>
        </div>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      {notice && <div className="alert success-alert" role="status">{notice}</div>}
      <div className="volunteer-list">
        {issues.length ? (
          issues.map((issue) => (
            <article className="panel volunteer-card" key={issue.id}>
              <div className="volunteer-card-heading">
                <div>
                  <span className="eyebrow muted">
                    {issue.report_count} {issue.report_count === 1 ? 'COMMUNITY REPORT' : 'COMMUNITY REPORTS'} ·{' '}
                    {timeAgo(issue.updated_at).toUpperCase()}
                  </span>
                  <h2>{prettyCategory(issue.category)}</h2>
                </div>
                <span className={`status-pill ${issue.status}`}>{prettyStatus(issue.status)}</span>
              </div>
              <p>{issue.description}</p>
              <div className="report-meta">
                <span>
                  <Icon name="pin" size={14} /> {issue.latitude.toFixed(5)}, {issue.longitude.toFixed(5)}
                </span>
                <span className="volunteer-availability">
                  {issue.volunteered_by_me
                    ? 'Your organization is supporting this issue'
                    : issue.volunteer_assigned
                    ? 'Another organization is supporting this issue'
                    : 'Open for community support'}
                </span>
              </div>
              {!issue.volunteer_assigned && (
                <button
                  className="primary-button small"
                  disabled={busyId === issue.id}
                  onClick={() => void claim(issue)}
                >
                  {busyId === issue.id ? 'Saving…' : 'Volunteer to support'}
                  <Icon name="arrow" size={14} />
                </button>
              )}
              {issue.volunteer_assigned && <CommunityActivityFeed issueId={issue.id} token={token} />}
              {issue.volunteered_by_me && (
                <div className="volunteer-update">
                  <label className="review-note-field">
                    Community update
                    <textarea
                      value={notes[issue.id] ?? ''}
                      onChange={(event) =>
                        setNotes((previous) => ({ ...previous, [issue.id]: event.target.value }))
                      }
                      minLength={8}
                      maxLength={1000}
                      rows={2}
                      placeholder="Describe the outreach, check, or support your organization provided."
                    />
                  </label>
                  <div className="review-actions">
                    <button
                      className="primary-button small"
                      disabled={busyId === issue.id || (notes[issue.id] ?? '').trim().length < 8}
                      onClick={() => void addActivity(issue, 'update')}
                    >
                      Record activity
                    </button>
                    <button
                      className="reject-button"
                      disabled={busyId === issue.id || (notes[issue.id] ?? '').trim().length < 8}
                      onClick={() => void addActivity(issue, 'escalate')}
                    >
                      Escalate to authorities
                    </button>
                  </div>
                </div>
              )}
            </article>
          ))
        ) : (
          <div className="empty-list">
            <span className="empty-icon">
              <Icon name="check" size={20} />
            </span>
            <h2>No active issues right now.</h2>
            <p>Verified unresolved road issues will appear here when they need community support.</p>
          </div>
        )}
      </div>
    </>
  )
}
