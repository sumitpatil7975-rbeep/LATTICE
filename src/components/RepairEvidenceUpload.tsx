import { useState } from 'react'
import { request } from '../api'
import type { RepairEvidence } from '../types'

interface RepairEvidenceUploadProps {
  issueId: string
  kind: 'before' | 'after'
  token: string
  onUploaded: () => void | Promise<void>
}

export function RepairEvidenceUpload({
  issueId,
  kind,
  token,
  onUploaded,
}: RepairEvidenceUploadProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function upload(file: File | undefined, input: HTMLInputElement) {
    if (!file) return
    setBusy(true)
    setError('')
    const form = new FormData()
    form.append('kind', kind)
    form.append('image', file)
    try {
      await request<RepairEvidence>(`/api/v1/issues/${issueId}/evidence`, token, {
        method: 'POST',
        body: form,
      })
      await onUploaded()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not upload repair photo')
    } finally {
      setBusy(false)
      input.value = ''
    }
  }

  return (
    <label className="evidence-upload">
      <span>{busy ? 'Uploading…' : `Upload ${kind} photo`}</span>
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={busy}
        onChange={(event) => void upload(event.target.files?.[0], event.currentTarget)}
      />
      {error && <small role="alert">{error}</small>}
    </label>
  )
}
