// Leaflet touches `window`, so this module is only loaded in the browser (see map.tsx).
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect } from 'react'
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'

export interface LatLng {
  lat: number
  lng: number
}

const pinIcon = L.divIcon({
  className: '',
  iconSize: [40, 40],
  iconAnchor: [20, 38],
  html: `<svg viewBox="0 0 24 24" width="40" height="40" fill="#1B3F66" stroke="#fff" stroke-width="1.5"><path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7z"/><circle cx="12" cy="9" r="2.5" fill="#fff"/></svg>`,
})

const washerIcon = L.divIcon({
  className: '',
  iconSize: [40, 40],
  iconAnchor: [20, 20],
  html: `<div style="width:40px;height:40px;border-radius:999px;background:#2E6DA4;border:3px solid #fff;display:grid;place-items:center;box-shadow:0 2px 8px rgba(0,0,0,.3)"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg></div>`,
})

const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'

function Recenter({ center, zoom }: { center: LatLng; zoom?: number }) {
  const map = useMap()
  useEffect(() => {
    map.setView([center.lat, center.lng], zoom ?? map.getZoom(), { animate: true })
  }, [map, center.lat, center.lng, zoom])
  return null
}

function ClickToPick({ onPick }: { onPick: (pos: LatLng) => void }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) })
  return null
}

export function PickerMap({
  value,
  onChange,
  height = 280,
}: {
  value: LatLng
  onChange: (pos: LatLng) => void
  height?: number
}) {
  return (
    <MapContainer center={[value.lat, value.lng]} zoom={16} style={{ height }} scrollWheelZoom={false}>
      <TileLayer url={TILE_URL} attribution={ATTRIBUTION} />
      <Recenter center={value} />
      <ClickToPick onPick={onChange} />
      <Marker
        position={[value.lat, value.lng]}
        icon={pinIcon}
        draggable
        eventHandlers={{
          dragend: (e) => {
            const { lat, lng } = (e.target as L.Marker).getLatLng()
            onChange({ lat, lng })
          },
        }}
      />
    </MapContainer>
  )
}

export function TrackingMap({
  address,
  washer,
  height = 280,
}: {
  address: LatLng
  washer?: LatLng
  height?: number
}) {
  return (
    <MapContainer center={[address.lat, address.lng]} zoom={15} style={{ height }} scrollWheelZoom={false}>
      <TileLayer url={TILE_URL} attribution={ATTRIBUTION} />
      <FitBounds address={address} washer={washer} />
      <Marker position={[address.lat, address.lng]} icon={pinIcon} />
      {washer && <Marker position={[washer.lat, washer.lng]} icon={washerIcon} />}
    </MapContainer>
  )
}

function FitBounds({ address, washer }: { address: LatLng; washer?: LatLng }) {
  const map = useMap()
  const hasWasher = Boolean(washer)
  useEffect(() => {
    if (!washer) {
      map.setView([address.lat, address.lng], 15)
      return
    }
    map.fitBounds(
      [
        [address.lat, address.lng],
        [washer.lat, washer.lng],
      ],
      { padding: [48, 48], maxZoom: 16 },
    )
    // Refit only when the washer appears, not on every position update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, address.lat, address.lng, hasWasher])
  return null
}
