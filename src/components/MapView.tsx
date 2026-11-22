import { useEffect, useMemo } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import type { Issue } from '../types'
import { prettyCategory, prettyStatus } from '../api'

const defaultCenter: [number, number] = [12.9716, 77.5946]

function FitIssues({ bounds }: { bounds: [number, number][] }) {
  const map = useMap()
  useEffect(() => {
    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 })
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 14)
    }
  }, [bounds, map])
  return null
}

function markerIcon(status: string) {
  const color =
    status === 'in_progress' ? '#c37b22' : status === 'under_review' ? '#6b7a70' : '#d4573d'
  return L.divIcon({
    className: 'issue-marker-wrap',
    html: `<span class="issue-marker" style="--marker-color:${color}"><i></i></span>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  })
}

interface MapViewProps {
  issues: Issue[]
  className?: string
  regionLabel?: string
}

export function IssueMap({
  issues,
  className = '',
  regionLabel = 'Civic Coverage Zone',
}: MapViewProps) {
  const bounds = useMemo(
    () => issues.map((issue) => [issue.latitude, issue.longitude] as [number, number]),
    [issues]
  )
  const center = bounds[0] ?? defaultCenter

  return (
    <div className={`map-frame ${className}`}>
      <MapContainer
        center={center}
        zoom={12}
        scrollWheelZoom={false}
        className="map-canvas"
      >
        <FitIssues bounds={bounds} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {issues.map((issue) => (
          <Marker
            key={issue.id}
            position={[issue.latitude, issue.longitude]}
            icon={markerIcon(issue.status)}
          >
            <Popup>
              <strong>{prettyCategory(issue.category)}</strong>
              <br />
              <span>{issue.description}</span>
              <br />
              <small>
                {prettyStatus(issue.status)} · {issue.report_count}{' '}
                {issue.report_count === 1 ? 'report' : 'reports'}
              </small>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
      {issues.length === 0 && (
        <div className="map-empty">
          <span className="map-empty-pin">⌖</span>
          <strong>Issues will appear here</strong>
          <span>Verified reports near your community show up on the map.</span>
        </div>
      )}
      <span className="map-region">{regionLabel}</span>
    </div>
  )
}

export { IssueMap as MapView }
