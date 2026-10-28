import { useEffect, useMemo } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import type { Issue } from './api'

const defaultCenter: [number, number] = [13.128, 77.58]

function FitIssues({ bounds }: { bounds: [number, number][] }) {
  const map = useMap()
  useEffect(() => {
    if (bounds.length > 1) map.fitBounds(bounds, { padding: [28, 28], maxZoom: 15 })
    else if (bounds.length === 1) map.setView(bounds[0], 15)
  }, [bounds, map])
  return null
}

function markerIcon(status: string) {
  const color = status === 'in_progress' ? '#c37b22' : status === 'under_review' ? '#6b7a70' : '#d4573d'
  return L.divIcon({
    className: 'issue-marker-wrap',
    html: `<span class="issue-marker" style="--marker-color:${color}"><i></i></span>`,
    iconSize: [25, 25],
    iconAnchor: [12, 12],
  })
}

export function IssueMap({ issues, className = '' }: { issues: Issue[]; className?: string }) {
  const bounds = useMemo(() => issues.map((issue) => [issue.latitude, issue.longitude] as [number, number]), [issues])
  const center = bounds[0] ?? defaultCenter
  return (
    <div className={`map-frame ${className}`}>
      <MapContainer center={center} zoom={12} scrollWheelZoom={false} className="map-canvas">
        <FitIssues bounds={bounds} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {issues.map((issue) => (
          <Marker key={issue.id} position={[issue.latitude, issue.longitude]} icon={markerIcon(issue.status)}>
            <Popup>
              <strong>{issue.category.replaceAll('_', ' ')}</strong><br />
              {issue.description}<br />
              <small>{issue.report_count} {issue.report_count === 1 ? 'report' : 'reports'}</small>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
      {issues.length === 0 && <div className="map-empty"><span className="map-empty-pin">⌖</span><strong>Issues will appear here</strong><span>Verified reports near your community show up on the map.</span></div>}
      <span className="map-region">North Bengaluru</span>
    </div>
  )
}
