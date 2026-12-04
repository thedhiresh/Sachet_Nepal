import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, AlertTriangle, ArrowDownToLine, ArrowRight, Bell, CheckCircle2, ExternalLink, Info, MapPin, Radio, Shield, Thermometer, Wifi, WifiOff, Wind, Waves } from 'lucide-react'
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import MapView from '../components/MapView.jsx'
import useRegion from '../lib/useRegion.js'
import api, { getApiError } from '../lib/api.js'
import { safetyAdvice } from '../lib/content.js'
import { koshiCenter, raptiCenter } from '../lib/map.js'

const demoReadings = Array.from({ length: 14 }, (_, index) => ({
  timestamp: new Date(Date.now() - (13 - index) * 2 * 60 * 60 * 1000).toISOString(),
  distanceCm: [40, 38, 37, 35, 33, 31, 29, 28, 27, 29, 27, 26, 28, 27][index],
  zone: index > 8 ? 'ALERT' : 'SAFE',
}))
const demoAlerts = [
  { _id: 'demo-1', toZone: 'ALERT', fromZone: 'SAFE', distanceCm: 27, timestamp: new Date(Date.now() - 35 * 60000) },
  { _id: 'demo-2', toZone: 'SAFE', fromZone: 'ALERT', distanceCm: 33, timestamp: new Date(Date.now() - 4 * 3600000) },
]

function formatTime(value) {
  if (!value) return 'Waiting for first reading'
  return new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
}

function StatusIndicator({ zone, noReading }) {
  if (noReading) return <span className="status-pill status-unknown"><i />NO READING</span>
  return <span className={`status-pill status-${zone.toLowerCase()}`}><i />{zone}</span>
}

function SubscriptionForm({ region }) {
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [telegramChatId, setTelegramChatId] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    setBusy(true)
    try {
      const { data } = await api.post('/subscribe', {
        email,
        ...(phone ? { phone } : {}),
        ...(telegramChatId ? { telegramChatId } : {}),
        region,
      })
      setMessage(data.message)
      setEmail('')
      setPhone('')
      setTelegramChatId('')
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setBusy(false)
    }
  }

  return <form className="subscribe-form" onSubmit={submit}>
    <div className="subscription-fields"><label>Email for alerts<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label><label>Optional phone<input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+977…" /></label><label>Optional Telegram chat ID<input value={telegramChatId} onChange={(event) => setTelegramChatId(event.target.value)} placeholder="Chat ID" /></label><button className="button button-primary button-small" disabled={busy}><Bell size={15} />{busy ? 'Saving…' : 'Subscribe'}</button></div>
    {message && <small className="form-success" role="status">{message}</small>}{error && <small className="form-error" role="alert">{error}</small>}
    <small className="muted-copy">SMS/Telegram delivery requires a configured notification provider.</small>
  </form>
}

export default function RegionDashboard({ region }) {
  const isDemo = region === 'koshi'
  const data = useRegion(region)
  const [places, setPlaces] = useState([])
  const [placesError, setPlacesError] = useState('')
  const status = data.status?.status
  const zone = isDemo ? 'ALERT' : status?.zone
  const noReading = !isDemo && status?.distanceCm == null
  const readings = isDemo ? demoReadings : data.readings
  const alerts = isDemo ? demoAlerts : data.alerts
  const thresholds = data.status?.thresholds || { dangerEnterCm: 15, alertEnterCm: 30 }
  const chartData = useMemo(() => readings.map((reading) => ({
    ...reading,
    label: new Date(reading.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric' }),
  })), [readings])
  const advice = noReading ? {
    title: 'No current sensor reading',
    points: ['Do not interpret a missing reading as a safe condition.', 'Use official local notices and contact local authorities for guidance.'],
  } : safetyAdvice[zone || 'SAFE']

  const flow = status?.flow ?? (noReading ? null : 0.6)
  const flowLabel = status?.flow != null ? 'Sensor reading' : flow == null ? 'Waiting for sensor' : 'Simulated estimate'
  const gaugeDistanceCm = status?.distanceCm ?? (isDemo ? 27 : null)
  const gaugeFillPercent = gaugeDistanceCm == null ? 4 : Math.min(95, Math.max(12, 100 - gaugeDistanceCm))
  const placeDirectoryPath = `/dashboard/places?region=${region}`
  const mapCenter = isDemo ? koshiCenter : raptiCenter

  useEffect(() => {
    let active = true
    api.get(`/places?region=${region}`)
      .then(({ data: response }) => {
        if (active) {
          setPlaces(response.places || [])
          setPlacesError('')
        }
      })
      .catch((requestError) => {
        if (active) setPlacesError(getApiError(requestError))
      })
    return () => { active = false }
  }, [region])

  return <div className="page-stack">
    {isDemo && <div className="demo-ribbon"><Info size={16} /><span><strong>Demo data</strong> — Koshi is static sample data and has no live device connection.</span></div>}
    {data.error && <div className="inline-alert" role="alert"><WifiOff size={17} />{data.error}<button onClick={data.reload}>Retry</button></div>}
    <div className="region-heading"><div><span className="section-kicker">{isDemo ? 'STATIC SAMPLE REGION' : 'LIVE REGION · BHARATPUR, CHITWAN'}</span><h2>{isDemo ? 'Koshi' : 'Rapti'} water monitoring</h2><p>{isDemo ? 'Example layout preview only. No live readings are connected.' : 'Distance-to-water readings and local device health.'}</p></div>{!isDemo && <span className={`connection-indicator ${status?.deviceOnline ? 'connected' : 'disconnected'}`}>{status?.deviceOnline ? <Wifi size={15} /> : <WifiOff size={15} />}{status?.deviceOnline ? 'Device online' : 'Device offline'}</span>}</div>

    <section className={`hero-status-panel zone-panel-${noReading ? 'unknown' : (zone || 'SAFE').toLowerCase()}`}>
      <div className="hero-status-copy"><span className="status-eyebrow"><span className={`status-live-dot ${data.live ? 'is-live' : 'is-not-live'}`} />{isDemo ? 'SAMPLE STATUS' : data.live ? 'LIVE UPDATES CONNECTED' : 'LIVE UPDATES RECONNECTING'}</span><div className="hero-zone-line"><h3>{noReading ? 'AWAITING READING' : zone}</h3><StatusIndicator zone={zone || 'SAFE'} noReading={noReading} /></div><p>{noReading ? 'No reading received yet. This does not indicate safe conditions.' : zone === 'DANGER' ? 'Water level is in the danger zone. Follow official local instructions.' : zone === 'ALERT' ? 'Water is approaching the alert threshold. Prepare and monitor official notices.' : 'Current reading is above the alert threshold.'}</p><div className="hero-status-meta"><span><Activity size={15} />{status?.distanceCm == null ? '—' : `${status.distanceCm} cm`}<small>distance to water</small></span><span><Radio size={15} />{formatTime(status?.timestamp)}<small>last updated</small></span></div></div>
      <div className="hero-status-visual"><div className="water-gauge"><div className="gauge-track"><div className="gauge-fill" style={{ height: `${gaugeFillPercent}%` }} /><span className="gauge-mark gauge-safe" /><span className="gauge-mark gauge-alert" /><span className="gauge-mark gauge-danger" /></div><div className="gauge-labels"><span>SAFE <small>&gt; {thresholds.alertEnterCm} cm</small></span><span>ALERT <small>≤ {thresholds.alertEnterCm} cm</small></span><span>DANGER <small>≤ {thresholds.dangerEnterCm} cm</small></span></div></div><small className="gauge-caption">Thresholds configured by an administrator. Field calibration required.</small></div>
    </section>

    <section className="metric-grid" aria-label="Current environmental data">
      <article className="metric-card"><span className="metric-icon metric-water"><Waves size={19} /></span><small>Water level zone</small><strong className={`text-${noReading ? 'muted' : zone.toLowerCase()}`}>{noReading ? 'No reading' : zone}</strong><span>{status?.distanceCm == null ? 'Distance unavailable' : `${status.distanceCm} cm to water`}</span></article>
      <article className="metric-card"><span className="metric-icon metric-flow"><Activity size={19} /></span><small>Water current / flow</small><strong>{flow == null ? '—' : `${Number(flow).toFixed(1)} m/s`}</strong><span>{flowLabel}</span></article>
      <article className="metric-card"><span className="metric-icon metric-weather"><Thermometer size={19} /></span><small>Temperature · humidity</small><strong>{data.weather ? `${data.weather.temperatureC}°C · ${data.weather.humidityPercent}%` : 'Unavailable'}</strong><span>{data.weather ? 'Open-Meteo current conditions' : data.weatherError || 'Waiting for weather service'}</span></article>
      <article className="metric-card"><span className="metric-icon metric-aqi"><Wind size={19} /></span><small>Air quality index</small><strong>{data.weather ? data.weather.aqi : 'Unavailable'}</strong><span>{data.weather ? `${data.weather.aqiCategory} · Open-Meteo` : 'No air quality reading'}</span></article>
    </section>

    <div className="region-grid">
      <section className="panel chart-panel"><div className="panel-heading"><div><span className="section-kicker">WATER DISTANCE</span><h3>Recent readings</h3></div><div className="segmented-control" role="group" aria-label="Reading time range"><button className={data.range === '24h' ? 'selected' : ''} onClick={() => data.setRange('24h')}>24 hours</button><button className={data.range === '7d' ? 'selected' : ''} onClick={() => data.setRange('7d')}>7 days</button></div></div>
        <div className="region-chart">{chartData.length ? <ResponsiveContainer width="100%" height="100%"><LineChart data={chartData} margin={{ top: 16, right: 14, left: -20, bottom: 3 }}><CartesianGrid strokeDasharray="3 5" stroke="var(--line)" vertical={false} /><XAxis dataKey="label" minTickGap={30} tick={{ fontSize: 10, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><YAxis domain={[0, 'auto']} tick={{ fontSize: 10, fill: 'var(--muted)' }} axisLine={false} tickLine={false} /><Tooltip /><ReferenceLine y={thresholds.alertEnterCm} stroke="#c27b16" strokeDasharray="5 5" label={{ value: 'Alert', position: 'insideTopRight', fontSize: 10, fill: '#9b691e' }} /><ReferenceLine y={thresholds.dangerEnterCm} stroke="#c64242" strokeDasharray="5 5" label={{ value: 'Danger', position: 'insideTopRight', fontSize: 10, fill: '#c64242' }} /><Line type="monotone" dataKey="distanceCm" name="Distance (cm)" stroke="#226b9b" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} /></LineChart></ResponsiveContainer> : <div className="chart-empty"><span><Activity size={20} /></span><strong>{isDemo ? 'Demo chart data is shown above when loaded.' : 'No readings in this period'}</strong><p>New device readings will appear here automatically.</p></div>}</div><div className="chart-footnote"><span><i className="legend-line" />Distance to water</span><span><i className="legend-dash legend-alert" />Alert threshold ({thresholds.alertEnterCm} cm)</span><span><i className="legend-dash legend-danger" />Danger threshold ({thresholds.dangerEnterCm} cm)</span></div>
      </section>
      <section className="panel safety-panel"><div className="panel-heading"><div><span className="section-kicker">PRACTICAL GUIDANCE</span><h3>Safety tips</h3></div><Shield size={18} /></div><div className={`safety-content safety-${noReading ? 'unknown' : (zone || 'SAFE').toLowerCase()}`}><span className="safety-status">{noReading ? 'STATUS UNAVAILABLE' : `CURRENT ZONE · ${zone}`}</span><h4>{advice.title}</h4><ul>{advice.points.map((point) => <li key={point}><span><CheckCircle2 size={15} /></span>{point}</li>)}</ul><p>Always follow official instructions from local authorities.</p></div></section>
    </div>

    <div className="region-grid region-lower-grid">
      <section className="panel alert-history-panel"><div className="panel-heading"><div><span className="section-kicker">DEVICE HISTORY</span><h3>Alert history</h3></div><span className="history-count">{alerts.length} changes</span></div>
        {alerts.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Time</th><th>Zone change</th><th>Distance</th></tr></thead><tbody>{alerts.map((alert) => <tr key={alert._id || `${alert.timestamp}-${alert.toZone}`}><td>{formatTime(alert.timestamp)}</td><td><span className={`zone-change zone-${alert.toZone.toLowerCase()}`}>{alert.fromZone || '—'} <ArrowRight size={13} /> {alert.toZone}</span></td><td>{alert.distanceCm} cm</td></tr>)}</tbody></table></div> : <div className="compact-empty">No zone changes have been recorded.</div>}
      </section>
      <section className="panel device-panel"><div className="panel-heading"><div><span className="section-kicker">SENSOR HEALTH</span><h3>Device status</h3></div><Radio size={18} /></div><div className="device-health-list"><div><span>Device ID</span><strong>{status?.deviceId || (isDemo ? 'KOSHI-DEMO' : 'Not configured')}</strong></div><div><span>Connection</span><strong className={status?.deviceOnline ? 'health-online' : 'health-offline'}><i />{isDemo ? 'Demo only' : status?.deviceOnline ? 'Online' : 'Offline / waiting'}</strong></div><div><span>Last seen</span><strong>{formatTime(status?.timestamp)}</strong></div><div><span>Signal / battery</span><strong>{status?.signal != null || status?.battery != null ? `${status.signal ?? '—'}% / ${status.battery ?? '—'}%` : 'Not reported'}</strong></div></div></section>
    </div>

    <section className="panel subscription-panel"><div className="subscription-copy"><span className="subscription-icon"><Bell size={20} /></span><div><span className="section-kicker">STAY INFORMED</span><h3>Subscribe to {isDemo ? 'Koshi' : 'Rapti'} alerts</h3><p>{isDemo ? 'Koshi is a demo region. Save your contact preference, but no live sensor alerts are currently connected.' : 'Email alerts are stored securely. SMS and Telegram can be connected through notification adapters.'}</p></div></div><SubscriptionForm region={region} /></section>

    <div className="region-grid region-lower-grid">
      <section className="panel checklist-panel"><div className="panel-heading"><div><span className="section-kicker">BE PREPARED</span><h3>Evacuation checklist</h3></div><button className="icon-button print-button" onClick={() => window.print()} aria-label="Print evacuation checklist"><ArrowDownToLine size={17} /></button></div><div className="checklist-items"><label><input type="checkbox" /> Drinking water and essential medicines</label><label><input type="checkbox" /> Identification and important documents</label><label><input type="checkbox" /> Charged phone, power bank, and torch</label><label><input type="checkbox" /> Family meeting point and safe route</label></div><small>Adapt this checklist to local authority guidance.</small></section>
      <section className="panel nearby-preview"><div className="panel-heading"><div><span className="section-kicker">LOCAL RESOURCES</span><h3>Nearby help in {isDemo ? 'Koshi' : 'Rapti'}</h3></div><Link to={placeDirectoryPath}>See places<ExternalLink size={14} /></Link></div>{placesError && <div className="inline-alert" role="alert">{placesError}</div>}<MapView key={region} places={places} center={mapCenter} zoom={12} className="resource-map" /><div className="nearby-preview-foot"><span><MapPin size={14} />{places.length} editable listing{places.length === 1 ? '' : 's'} · verify before relying</span><Link to={placeDirectoryPath}>Browse places<ArrowRight size={14} /></Link></div></section>
    </div>
    <div className="safety-disclaimer"><AlertTriangle size={16} /><span>Prototype only. Measurements and thresholds are not field-calibrated. Follow official forecasts and instructions; do not rely on this site as the sole basis for an emergency decision.</span></div>
  </div>
}
