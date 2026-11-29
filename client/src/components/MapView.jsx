import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet'
import { defaultMarkerIcon, raptiCenter } from '../lib/map.js'

export default function MapView({ places = [], center = raptiCenter, zoom = 12, className = '' }) {
  return (
    <div className={`map-frame ${className}`}>
      <MapContainer center={center} zoom={zoom} scrollWheelZoom={false}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {places.map((place) => (
          <Marker
            key={place._id || `${place.name}-${place.latitude}`}
            position={[place.latitude, place.longitude]}
            icon={defaultMarkerIcon}
          >
            <Popup><strong>{place.name}</strong><br />{place.address}<br />{place.category}</Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  )
}
