import { FormEvent, useEffect, useState } from 'react'
import { request, prettyCategory } from '../api'
import type { Report } from '../types'
import { categories } from '../types'
import { Icon } from '../components/Icon'

interface ReportPageProps {
  token: string
  onCreated: () => void | Promise<void>
}

export function ReportPage({ token, onCreated }: ReportPageProps) {
  const [category, setCategory] = useState<string>('pothole')
  const [description, setDescription] = useState('')
  const [severity, setSeverity] = useState('unspecified')
  const [latitude, setLatitude] = useState('')
  const [longitude, setLongitude] = useState('')
  const [image, setImage] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview)
    }
  }, [imagePreview])

  function chooseImage(file?: File) {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Choose a photo file.')
      return
    }
    setImage(file)
    setError('')
    setImagePreview(URL.createObjectURL(file))
  }

  function useLocation() {
    setError('')
    if (!navigator.geolocation) {
      setError('Location services are not available in this browser.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLatitude(coords.latitude.toFixed(6))
        setLongitude(coords.longitude.toFixed(6))
      },
      () => setError('We could not read your location. You can enter the coordinates manually.'),
      { enableHighAccuracy: true, timeout: 12000 }
    )
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (!image) {
      setError('Add a photo so the review team can assess the report.')
      return
    }
    if (!latitude || !longitude) {
      setError('Add a location or use your current location.')
      return
    }

    const form = new FormData()
    form.append('category', category)
    form.append('description', description)
    form.append('severity', severity)
    form.append('latitude', latitude)
    form.append('longitude', longitude)
    form.append('image', image)

    setBusy(true)
    try {
      await request<Report>('/api/v1/reports', token, { method: 'POST', body: form })
      await onCreated()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not submit your report')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="page-heading compact-heading">
        <div>
          <span className="eyebrow muted">HELP YOUR COMMUNITY RESPOND</span>
          <h1>
            Report a road hazard<span className="heading-period">.</span>
          </h1>
          <p>Share a clear photo and location. Your report will be reviewed before it appears on the map.</p>
        </div>
      </div>
      <form className="report-layout" onSubmit={submit}>
        <div className="panel report-form-panel">
          <div className="form-section-heading">
            <span className="step-number">01</span>
            <div>
              <h2>What did you find?</h2>
              <p>Choose the closest match and add a short description.</p>
            </div>
          </div>
          <label className="field-label">
            Hazard type
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {categories.map((value) => (
                <option key={value} value={value}>
                  {prettyCategory(value)}
                </option>
              ))}
            </select>
          </label>
          <label className="field-label">
            What should the review team know?
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="For example: a deep pothole near the bus stop, difficult for cyclists to avoid…"
              minLength={8}
              maxLength={2000}
              rows={4}
              required
            />
          </label>
          <div className="severity-block">
            <span className="field-label-text">How serious does it seem?</span>
            <div className="severity-options">
              {[
                ['unspecified', 'Not sure'],
                ['low', 'Low'],
                ['moderate', 'Moderate'],
                ['high', 'High'],
              ].map(([value, label]) => (
                <button
                  type="button"
                  key={value}
                  className={severity === value ? 'severity-choice selected' : 'severity-choice'}
                  onClick={() => setSeverity(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            <span className="field-hint">This is your estimate. A reviewer will confirm it.</span>
          </div>
          <div className="form-section-heading location-heading">
            <span className="step-number">02</span>
            <div>
              <h2>Where is it?</h2>
              <p>Use your current location or enter map coordinates.</p>
            </div>
          </div>
          <button className="location-button" type="button" onClick={useLocation}>
            <Icon name="pin" />
            <span>Use my current location</span>
            <small>GPS</small>
          </button>
          <div className="coordinate-grid">
            <label className="field-label">
              Latitude
              <input
                type="number"
                step="any"
                min="-90"
                max="90"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                placeholder="12.9716"
                required
              />
            </label>
            <label className="field-label">
              Longitude
              <input
                type="number"
                step="any"
                min="-180"
                max="180"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                placeholder="77.5946"
                required
              />
            </label>
          </div>
        </div>
        <div className="report-side-column">
          <div className="panel photo-panel">
            <div className="form-section-heading">
              <span className="step-number">03</span>
              <div>
                <h2>Add a photo</h2>
                <p>Private photo · saved with your report</p>
              </div>
            </div>
            <label className={`upload-zone ${imagePreview ? 'has-image' : ''}`}>
              {imagePreview ? (
                <img src={imagePreview} alt="Selected road hazard" />
              ) : (
                <>
                  <span className="upload-icon">
                    <Icon name="camera" size={21} />
                  </span>
                  <strong>Choose a photo</strong>
                  <span>or drag and drop here</span>
                  <small>Photo helps people understand the issue</small>
                </>
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onChange={(e) => chooseImage(e.target.files?.[0])}
              />
            </label>
            {image && (
              <button
                type="button"
                className="remove-photo"
                onClick={() => {
                  setImage(null)
                  setImagePreview('')
                }}
              >
                Remove photo
              </button>
            )}
          </div>
          <div className="review-info">
            <span className="info-mark">✳</span>
            <p>
              <strong>What happens next?</strong>
              <br />A reviewer checks the details and groups reports that point to the same issue. You can follow any status updates under My reports.
            </p>
          </div>
          {error && <div className="form-error" role="alert">{error}</div>}
          <button className="primary-button full-button submit-report" disabled={busy}>
            {busy ? 'Submitting…' : 'Submit report'}
            <Icon name="arrow" />
          </button>
          <span className="form-footnote">Your report is shared with the LATTICE community team.</span>
        </div>
      </form>
    </>
  )
}
