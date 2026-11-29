import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, ArrowRight, BellRing, MapPin, Radio, RefreshCw, ShieldAlert, Waves } from 'lucide-react'
import MapView from '../components/MapView.jsx'
import api, { getApiError } from '../lib/api.js'
import { koshiCenter, raptiCenter } from '../lib/map.js'
import { useAuth } from '../lib/useAuth.js'

function RegionSummary({ region, status, loading, error }) {
  const demo = region === 'koshi'
  const label = status?.status?.distanceCm == null && !demo ? 'Awaiting reading' : status?.status?.zone || 'Loading'
  const zone = status?.status?.distanceCm == null && !demo ? 'unknown' : status?.status?.zone?.toLowerCase() || 'unknown'
  return <Link to={`/dashboard/${region}`} className={`summary-card summary-${zone}`}>
    <div className="summary-card-top"><span className="summary-location"><MapPin size={16} />{demo ? 'Koshi' : 'Rapti · Bharatpur'}</span>{demo && <span className="demo-tag">DEMO DATA</span>}</div>
    <div className="summary-main"><span className={`status-pill status-${zone}`}><i />{label}</span><strong>{status?.status?.distanceCm == null ? '—' : `${status.status.distanceCm} cm`}</strong></div>
    <div className="summary-foot"><span>{error ? 'Connection unavailable' : loading ? 'Loading status…' : `Updated ${status?.status?.timestamp ? new Date(status.status.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'not yet'}`}</span><ArrowRight size={16} /></div>
  </Link>
}

export default function DashboardHome() {
  const { user } = useAuth()
  const [regionStatus, setRegionStatus] = useState({})
  const [alerts, setAlerts] = useState([])
  const [places, setPlaces] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    Promise.allSettled([
      api.get('/regions/rapti/status'),
      api.get('/regions/koshi/status'),
      api.get('/regions/rapti/alerts'),
      api.get('/places?region=rapti'),
    ]).then((results) => {
      if (!active) return
      if (results[0].status === 'fulfilled') setRegionStatus((previous) => ({ ...previous, rapti: results[0].value.data }))
      if (results[1].status === 'fulfilled') setRegionStatus((previous) => ({ ...previous, koshi: results[1].value.data }))
      else setError(getApiError(results[1].reason))
      if (results[2].status === 'fulfilled') setAlerts(results[2].value.data.alerts || [])
      if (results[3].status === 'fulfilled') setPlaces(results[3].value.data.places || [])
      setLoading(false)
    })
    return () => { active = false }
  }, [])

  const mapPlaces = [
    { name: 'Rapti monitoring point', address: 'Bharatpur, Chitwan', category: 'Sensor', latitude: raptiCenter[0], longitude: raptiCenter[1] },
    ...places,
    { name: 'Koshi monitoring point · demo', address: 'Demo data', category: 'Demo sensor', latitude: koshiCenter[0], longitude: koshiCenter[1] },
  ]

  return <div className="page-stack">
    <div className="page-intro-row"><div><span className="section-kicker">OVERVIEW</span><h2>Welcome, {user?.name}</h2><p>Current local readings and recent zone changes from monitored places.</p></div><Link to="/dashboard/rapti" className="button button-outline button-small">Open Rapti monitor<ArrowRight size={15} /></Link></div>
    {error && <div className="inline-alert" role="status"><Radio size={17} />{error}</div>}
    <section className="summary-grid" aria-label="Region status">
      {['rapti', 'koshi'].map((region) => <RegionSummary key={region} region={region} status={regionStatus[region]} loading={loading} error={error} />)}
      <article className="summary-mini-card"><span className="mini-card-icon"><BellRing size={18} /></span><span><small>Recent zone changes</small><strong>{alerts.length}</strong><em>Rapti alert history</em></span></article>
      <Link to="/dashboard/places" className="summary-mini-card"><span className="mini-card-icon"><MapPin size={18} /></span><span><small>Nearby resources</small><strong>{places.length || '—'}</strong><em>Editable placeholder listings</em></span><ArrowRight className="mini-card-arrow" size={16} /></Link>
    </section>
    <div className="home-columns">
      <section className="panel map-panel"><div className="panel-heading"><div><span className="section-kicker">LOCATION OVERVIEW</span><h3>Monitored places</h3></div><Link to="/dashboard/rapti">Rapti details<ArrowRight size={14} /></Link></div><MapView places={mapPlaces} center={raptiCenter} zoom={6} className="overview-map" /><p className="map-caption"><MapPin size={14} />Rapti is a live region. Koshi markers are demo-only.</p></section>
      <section className="panel recent-panel"><div className="panel-heading"><div><span className="section-kicker">RECENT ACTIVITY</span><h3>Zone changes</h3></div><Link to="/dashboard/rapti">View history<ArrowRight size={14} /></Link></div>
        {alerts.length ? <div className="recent-list">{alerts.slice(0, 5).map((alert) => <article key={alert._id || `${alert.timestamp}-${alert.toZone}`}><span className={`recent-zone zone-${alert.toZone.toLowerCase()}`}><ShieldAlert size={16} /></span><span className="recent-message"><strong>Rapti changed to {alert.toZone}</strong><small>{alert.distanceCm} cm from water</small></span><time>{alert.timestamp ? new Date(alert.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}</time></article>)}</div> : <div className="empty-state"><span><Activity size={20} /></span><h4>No zone changes yet</h4><p>Reading history will appear here as the Rapti sensor reports.</p><Link to="/dashboard/rapti">View sensor status<ArrowRight size={14} /></Link></div>}
      </section>
    </div>
    <div className="dashboard-note"><Waves size={16} /><span>Use official local notices for emergency decisions. The dashboard is a supplementary monitoring tool.</span><button onClick={() => window.print()} aria-label="Print dashboard"><RefreshCw size={15} /> Print</button></div>
  </div>
}
