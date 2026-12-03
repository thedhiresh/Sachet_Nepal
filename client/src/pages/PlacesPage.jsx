import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowUpRight, MapPin, Phone, Search, Shield, Users } from 'lucide-react'
import MapView from '../components/MapView.jsx'
import api, { getApiError } from '../lib/api.js'
import { placeCategories } from '../lib/content.js'
import { distanceKm, koshiCenter, raptiCenter } from '../lib/map.js'

const categories = ['All places', ...placeCategories]

export default function PlacesPage() {
  const [searchParams] = useSearchParams()
  const region = searchParams.get('region') === 'koshi' ? 'koshi' : 'rapti'
  const isDemo = region === 'koshi'
  const regionName = isDemo ? 'Koshi (demo)' : 'Rapti · Bharatpur'
  const regionCenter = isDemo ? koshiCenter : raptiCenter
  const basePoint = { latitude: regionCenter[0], longitude: regionCenter[1] }
  const [places, setPlaces] = useState([])
  const [category, setCategory] = useState('All places')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get(`/places?region=${region}`)
      .then(({ data }) => {
        setPlaces(data.places || [])
        setError('')
      })
      .catch((requestError) => setError(getApiError(requestError)))
      .finally(() => setLoading(false))
  }, [region])

  const filteredPlaces = useMemo(() => places.filter((place) => {
    const matchesCategory = category === 'All places' || place.category === category
    const matchesQuery = `${place.name} ${place.address} ${place.category}`.toLowerCase().includes(query.toLowerCase())
    return matchesCategory && matchesQuery
  }), [places, category, query])

  return <div className="page-stack">
    <div className="page-intro-row"><div><span className="section-kicker">{regionName.toUpperCase()}</span><h2>Nearby help · {isDemo ? 'Koshi' : 'Rapti'}</h2><p>Nearby community resources. Placeholder contact details must be verified before use.</p></div><span className="editable-note"><Shield size={15} />Admin-editable listings</span></div>
    <div className="places-toolbar"><div className="category-tabs" role="tablist" aria-label="Filter by resource category">{categories.map((item) => <button key={item} role="tab" aria-selected={category === item} className={category === item ? 'selected' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div><label className="places-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search nearby places" aria-label="Search nearby places" /></label></div>
    {error && <div className="inline-alert" role="alert">{error}</div>}
    <div className="places-layout">
      <section className="panel places-list-panel"><div className="panel-heading"><div><span className="section-kicker">COMMUNITY RESOURCES</span><h3>{filteredPlaces.length} places listed</h3></div><span className="editable-note"><Users size={15} />Review before relying</span></div>
        {loading ? <div className="loading-skeleton-list"><span /><span /><span /></div> : filteredPlaces.length ? <div className="place-list">{filteredPlaces.map((place) => {
          const km = distanceKm(basePoint, place)
          return <article className="place-card" key={place._id}>
            <div className="place-card-icon"><MapPin size={18} /></div><div className="place-card-info"><div className="place-card-title"><h4>{place.name}</h4>{place.editablePlaceholder && <span className="placeholder-tag">PLACEHOLDER</span>}</div><p>{place.address}</p><div className="place-meta"><span>{place.category}</span><i />{km.toFixed(1)} km from monitoring point</div>
              <div className="place-actions">{place.phone ? <a href={`tel:${place.phone}`} className="button button-outline button-small"><Phone size={14} />Call</a> : <span className="button button-disabled button-small" aria-disabled="true"><Phone size={14} />No phone listed</span>}<a className="button button-quiet button-small" href={`https://www.google.com/maps/dir/?api=1&destination=${place.latitude},${place.longitude}`} target="_blank" rel="noreferrer">Directions<ArrowUpRight size={14} /></a></div>
            </div>
          </article>
        })}</div> : <div className="empty-state"><span><MapPin size={20} /></span><h4>No places match this filter</h4><p>Try a different search or category.</p></div>}
        <p className="placeholder-warning"><Shield size={15} />These are editable placeholder listings, not verified or guaranteed emergency services.</p>
      </section>
      <section className="panel places-map-panel"><div className="panel-heading"><div><span className="section-kicker">MAP VIEW</span><h3>{isDemo ? 'Koshi demo area' : 'Bharatpur, Chitwan'}</h3></div><span className="map-key"><i />{isDemo ? 'Koshi demo' : 'Rapti area'}</span></div><MapView key={region} places={filteredPlaces} center={regionCenter} zoom={12} className="places-map" /><div className="map-caption"><MapPin size={14} />Approximate locations. Confirm directions and availability locally.</div></section>
    </div>
  </div>
}
