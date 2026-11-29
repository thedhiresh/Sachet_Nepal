import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Check, Edit3, LoaderCircle, MapPin, Plus, Save, Shield, Trash2, Users, X } from 'lucide-react'
import api, { getApiError } from '../lib/api.js'
import { useAuth } from '../lib/useAuth.js'

const initialPlace = {
  name: '', category: 'Volunteer groups', address: '', phone: '',
  region: 'rapti', latitude: 27.6767, longitude: 84.4328,
}

export default function AdminPage(preferences) {
  const { user } = useAuth()
  const [users, setUsers] = useState([])
  const [reviews, setReviews] = useState([])
  const [places, setPlaces] = useState([])
  const [messages, setMessages] = useState([])
  const [devices, setDevices] = useState([])
  const [thresholds, setThresholds] = useState({ dangerEnterCm: 15, dangerExitCm: 17, alertEnterCm: 30, alertExitCm: 32 })
  const [placeForm, setPlaceForm] = useState(initialPlace)
  const [editingPlace, setEditingPlace] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)

  async function loadAdminData() {
    const endpoints = ['/admin/users', '/admin/reviews', '/places', '/admin/messages', '/admin/devices', '/settings']
    const results = await Promise.allSettled(endpoints.map((endpoint) => api.get(endpoint)))
    const setters = [
      (data) => setUsers(data.users),
      (data) => setReviews(data.reviews),
      (data) => setPlaces(data.places),
      (data) => setMessages(data.messages),
      (data) => setDevices(data.devices),
      (data) => setThresholds(data.thresholds),
    ]
    const failures = []
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') setters[index](result.value.data)
      else failures.push(getApiError(result.reason))
    })
    if (failures.length) setError(`Some administrator data could not be loaded: ${failures.join('; ')}`)
    else setError('')
    setLoading(false)
  }

  // Initial data is fetched asynchronously; state updates happen after the API requests settle.
  // eslint-disable-next-line react/set-state-in-effect
  useEffect(() => { void loadAdminData() }, [])

  async function saveThresholds(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const { data } = await api.put('/admin/settings', Object.fromEntries(
        Object.entries(thresholds).map(([key, value]) => [key, Number(value)]),
      ))
      setThresholds(data.thresholds)
      setNotice('Threshold settings saved.')
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setSaving(false)
    }
  }

  async function updateReview(review, approved) {
    try {
      await api.patch(`/admin/reviews/${review._id}`, { approved })
      setReviews((previous) => previous.map((item) => item._id === review._id ? { ...item, approved } : item))
      setNotice(approved ? 'Review approved and published.' : 'Review hidden from the public page.')
    } catch (requestError) {
      setError(getApiError(requestError))
    }
  }

  async function updateRole(user) {
    const role = user.role === 'admin' ? 'user' : 'admin'
    try {
      const { data } = await api.patch(`/admin/users/${user._id}/role`, { role })
      setUsers((previous) => previous.map((item) => item._id === user._id ? { ...item, role: data.user.role } : item))
      setNotice(`${user.name} is now ${role}.`)
    } catch (requestError) {
      setError(getApiError(requestError))
    }
  }

  function openPlace(place = null) {
    setEditingPlace(place?._id || null)
    setPlaceForm(place ? {
      name: place.name,
      category: place.category,
      address: place.address,
      phone: place.phone || '',
      region: place.region,
      latitude: place.latitude,
      longitude: place.longitude,
    } : initialPlace)
    setModalOpen(true)
  }

  async function savePlace(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const payload = { ...placeForm, latitude: Number(placeForm.latitude), longitude: Number(placeForm.longitude) }
      if (editingPlace) await api.put(`/places/${editingPlace}`, payload)
      else await api.post('/places', payload)
      setModalOpen(false)
      setNotice(editingPlace ? 'Place updated.' : 'Place added.')
      await loadAdminData()
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setSaving(false)
    }
  }

  async function deletePlace(place) {
    if (!window.confirm(`Delete "${place.name}"?`)) return
    try {
      await api.delete(`/places/${place._id}`)
      setPlaces((previous) => previous.filter((item) => item._id !== place._id))
      setNotice('Place deleted.')
    } catch (requestError) {
      setError(getApiError(requestError))
    }
  }

  return <main className="admin-page">
    <header className="admin-header"><Link to="/dashboard/profile" className="brand-lockup"><span className="brand-symbol"><Shield size={20} /></span><span><strong>Sachet Nepal</strong><small>Administrator · {user?.name}</small></span></Link><div><button className="language-toggle" onClick={preferences.toggleLanguage}>{preferences.language === 'en' ? 'नेपाली' : 'English'}</button><button className="theme-toggle" onClick={preferences.toggleTheme} aria-label="Toggle display theme">{preferences.dark ? '☀' : '◐'}</button><Link className="admin-back" to="/dashboard"><ArrowLeft size={15} />Dashboard</Link></div></header>
    <section className="admin-content"><div className="admin-page-heading"><span className="section-kicker">ACCESS-CONTROLLED</span><h1>Administrator tools</h1><p>Manage review approvals, monitoring thresholds, users, locations, contact messages, and registered devices.</p></div>
      {error && <div className="inline-alert" role="alert">{error}<button onClick={loadAdminData}>Retry</button></div>}
      {notice && <div className="admin-notice" role="status"><Check size={16} />{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification"><X size={15} /></button></div>}
      {loading ? <div className="admin-loading"><LoaderCircle size={22} />Loading administrator data…</div> : <div className="admin-grid">
        <section className="panel admin-panel thresholds-panel"><div className="panel-heading"><div><span className="section-kicker">RAPTI WATER ZONES</span><h3>Threshold settings</h3></div><Save size={17} /></div><p className="admin-panel-intro">Changes affect server-side hysteresis. Validate these limits with qualified local experts before operational use.</p>
          <form className="threshold-form" onSubmit={saveThresholds}>{[['dangerEnterCm', 'Enter Danger at (cm)'], ['dangerExitCm', 'Return to Alert at (cm)'], ['alertEnterCm', 'Enter Alert at (cm)'], ['alertExitCm', 'Return to Safe at (cm)']].map(([key, label]) => <label key={key}>{label}<input type="number" min="0.1" max="1000" step="0.1" required value={thresholds[key]} onChange={(event) => setThresholds({ ...thresholds, [key]: event.target.value })} /></label>)}<button className="button button-primary button-small" disabled={saving}>{saving ? 'Saving…' : 'Save thresholds'}<Save size={15} /></button></form>
        </section>

        <section className="panel admin-panel users-panel"><div className="panel-heading"><div><span className="section-kicker">ACCOUNT ACCESS</span><h3>Users <span className="count-chip">{users.length}</span></h3></div><Users size={18} /></div>{users.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Action</th></tr></thead><tbody>{users.map((user) => <tr key={user._id}><td>{user.name}</td><td>{user.email}</td><td><span className={`role-chip role-${user.role}`}>{user.role}</span></td><td><button className="table-action" onClick={() => updateRole(user)}>{user.role === 'admin' ? 'Remove admin' : 'Make admin'}</button></td></tr>)}</tbody></table></div> : <div className="compact-empty">No user accounts found.</div>}</section>

        <section className="panel admin-panel reviews-admin-panel"><div className="panel-heading"><div><span className="section-kicker">PUBLIC TESTIMONIALS</span><h3>Review moderation <span className="count-chip">{reviews.filter((review) => !review.approved).length} pending</span></h3></div><Check size={18} /></div>{reviews.length ? <div className="moderation-list">{reviews.map((review) => <article key={review._id}><div className="moderation-meta"><strong>{review.name}</strong><span>{review.rating}/5 · {review.approved ? 'Published' : 'Pending approval'}</span></div><p>{review.comment}</p><button className={`table-action ${review.approved ? 'action-muted' : ''}`} onClick={() => updateReview(review, !review.approved)}>{review.approved ? 'Unpublish' : 'Approve review'}</button></article>)}</div> : <div className="compact-empty">No reviews have been submitted.</div>}</section>

        <section className="panel admin-panel places-admin-panel"><div className="panel-heading"><div><span className="section-kicker">LOCAL RESOURCE DIRECTORY</span><h3>Places <span className="count-chip">{places.length}</span></h3></div><button className="button button-primary button-small" onClick={() => openPlace()}><Plus size={15} />Add place</button></div>{places.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Name / address</th><th>Category</th><th>Region</th><th>Actions</th></tr></thead><tbody>{places.map((place) => <tr key={place._id}><td><strong>{place.name}</strong><small className="table-subtext">{place.address}</small></td><td>{place.category}</td><td>{place.region}</td><td><div className="table-actions"><button className="icon-button" onClick={() => openPlace(place)} aria-label={`Edit ${place.name}`}><Edit3 size={15} /></button><button className="icon-button danger-action" onClick={() => deletePlace(place)} aria-label={`Delete ${place.name}`}><Trash2 size={15} /></button></div></td></tr>)}</tbody></table></div> : <div className="compact-empty">No place listings yet.</div>}</section>

        <section className="panel admin-panel devices-panel"><div className="panel-heading"><div><span className="section-kicker">SENSOR NETWORK</span><h3>Devices <span className="count-chip">{devices.length}</span></h3></div><MapPin size={18} /></div>{devices.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Device</th><th>Region</th><th>Last seen</th><th>Health</th></tr></thead><tbody>{devices.map((device) => <tr key={device._id}><td>{device.deviceId}</td><td>{device.regionId?.name || '—'}</td><td>{device.lastSeen ? new Date(device.lastSeen).toLocaleString() : 'Never'}</td><td>{device.online ? 'Online' : 'Offline'}</td></tr>)}</tbody></table></div> : <div className="compact-empty">No devices registered. Seed the Rapti device to get started.</div>}</section>

        <section className="panel admin-panel messages-panel"><div className="panel-heading"><div><span className="section-kicker">INCOMING SUPPORT</span><h3>Contact messages <span className="count-chip">{messages.length}</span></h3></div></div>{messages.length ? <div className="messages-list">{messages.map((message) => <article key={message._id}><div><strong>{message.name}</strong><a href={`mailto:${message.email}`}>{message.email}</a></div><time>{new Date(message.createdAt).toLocaleDateString()}</time><p>{message.message}</p><span className="message-status">{message.status}</span></article>)}</div> : <div className="compact-empty">No contact messages yet.</div>}</section>
      </div>}
    </section>
    {modalOpen && <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setModalOpen(false)}><form className="dialog-card admin-place-form" onSubmit={savePlace}><div className="dialog-heading"><div><span className="section-kicker">RESOURCE DIRECTORY</span><h2>{editingPlace ? 'Edit place' : 'Add a place'}</h2></div><button type="button" className="icon-button" aria-label="Close dialog" onClick={() => setModalOpen(false)}><X size={18} /></button></div>
      <label>Name<input required minLength="2" maxLength="120" value={placeForm.name} onChange={(event) => setPlaceForm({ ...placeForm, name: event.target.value })} /></label><label>Category<select value={placeForm.category} onChange={(event) => setPlaceForm({ ...placeForm, category: event.target.value })}>{['Petrol pumps', 'Police stations', 'Hotels', 'Volunteer groups'].map((value) => <option key={value}>{value}</option>)}</select></label><label>Address<input required maxLength="250" value={placeForm.address} onChange={(event) => setPlaceForm({ ...placeForm, address: event.target.value })} /></label><label>Phone<input maxLength="40" value={placeForm.phone} onChange={(event) => setPlaceForm({ ...placeForm, phone: event.target.value })} /></label><div className="coordinate-fields"><label>Region<select value={placeForm.region} onChange={(event) => setPlaceForm({ ...placeForm, region: event.target.value })}><option value="rapti">Rapti</option><option value="koshi">Koshi</option></select></label><label>Latitude<input required type="number" min="-90" max="90" step="any" value={placeForm.latitude} onChange={(event) => setPlaceForm({ ...placeForm, latitude: event.target.value })} /></label><label>Longitude<input required type="number" min="-180" max="180" step="any" value={placeForm.longitude} onChange={(event) => setPlaceForm({ ...placeForm, longitude: event.target.value })} /></label></div><p className="muted-copy">Verify phone number and location before listing as an emergency resource.</p>{error && <p className="form-error" role="alert">{error}</p>}<button className="button button-primary form-submit" disabled={saving}>{saving ? 'Saving…' : 'Save place'}<Save size={15} /></button></form></div>}
  </main>
}
