import { useState } from 'react'
import { request, timeAgo } from '../api'
import type { SocietalActivity } from '../types'
import { Icon } from './Icon'

interface CommunityActivityFeedProps {
  issueId: string
  token: string
}

export function CommunityActivityFeed({ issueId, token }: CommunityActivityFeedProps) {
  const [open, setOpen] = useState(false)
  const [activities, setActivities] = useState<SocietalActivity[]>([])
  const [error, setError] = useState('')

  async function toggle() {
    if (open) {
      setOpen(false)
      return
    }
    if (!activities.length) {
      try {
        const rows = await request<SocietalActivity[]>(
          `/api/v1/issues/${issueId}/societal-activity`,
          token
        )
        setActivities(rows)
        setError('')
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Could not load community activity')
        return
      }
    }
    setOpen(true)
  }

  return (
    <div className="community-activity">
      <button className="text-button" type="button" onClick={() => void toggle()}>
        {open ? 'Hide community activity' : 'View community activity'}{' '}
        <Icon name="arrow" size={14} />
      </button>
      {error && (
        <span className="activity-error" role="alert">
          {error}
        </span>
      )}
      {open && (
        <div className="community-activity-list">
          {activities.length ? (
            activities.map((activity) => (
              <div className="community-activity-item" key={activity.id}>
                <strong>
                  {activity.action === 'claimed'
                    ? `${activity.actor_name} volunteered`
                    : `${activity.actor_name} · ${
                        activity.action === 'escalate' ? 'escalated' : 'community update'
                      }`}
                </strong>
                <p>{activity.note}</p>
                <small>{timeAgo(activity.created_at)}</small>
              </div>
            ))
          ) : (
            <p>No community activity has been recorded yet.</p>
          )}
        </div>
      )}
    </div>
  )
}
