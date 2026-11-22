import { useEffect, useState } from 'react'
import type { Report } from '../types'
import { Icon } from './Icon'

interface AuthenticatedImageProps {
  report: Report
  token: string
  className?: string
  alt: string
}

export function AuthenticatedImage({
  report,
  token,
  className = '',
  alt,
}: AuthenticatedImageProps) {
  const [src, setSrc] = useState('')
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => {
    let active = true
    let objectUrl = ''
    setSrc('')
    setUnavailable(false)

    // Direct web image URLs (e.g. Unsplash or public CDN)
    if (report.image_url.startsWith('http://') || report.image_url.startsWith('https://')) {
      setSrc(report.image_url)
      return
    }

    const headers = new Headers({ Authorization: `Bearer ${token}` })
    void fetch(report.image_url, { headers, credentials: 'same-origin' })
      .then((response) => {
        if (!response.ok) throw new Error('Photo unavailable')
        return response.blob()
      })
      .then((image) => {
        objectUrl = URL.createObjectURL(image)
        if (active) setSrc(objectUrl)
        else URL.revokeObjectURL(objectUrl)
      })
      .catch(() => {
        if (active) {
          setSrc('')
          setUnavailable(true)
        }
      })

    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [report.image_url, token])

  if (src) {
    return <img className={className} src={src} alt={alt} loading="lazy" />
  }

  const placeholder = unavailable ? 'Photo unavailable' : 'Loading photo'
  return (
    <div
      className={`${className} image-placeholder`}
      role="img"
      aria-label={`${alt}. ${placeholder}.`}
    >
      <Icon name="camera" size={18} />
      <span>{placeholder}</span>
    </div>
  )
}
