import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, ArrowRight, ChevronDown, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react'
import PublicNav from '../components/PublicNav.jsx'
import { emergencyContacts } from '../lib/content.js'
import api, { getApiError } from '../lib/api.js'

const COPYRIGHT_YEAR = new Date().getFullYear()

const faqs = [
  { question: 'Does Sachet Nepal predict floods or landslides?', answer: 'No. It displays readings from a prototype sensor and configurable threshold zones. Those thresholds are not scientifically validated forecasts. Follow official weather and emergency notices.' },
  { question: 'What happens if the internet goes offline?', answer: 'The existing on-site ESP32 can continue its local LCD and indicator behavior. The web dashboard will show stale or unavailable data until connectivity returns.' },
  { question: 'Are the nearby places verified emergency services?', answer: 'No. Current Rapti listings are editable placeholders for layout and need local verification before use.' },
  { question: 'How can a community receive alerts?', answer: 'Use the subscription form on the Rapti dashboard. Email subscriptions are recorded; SMS and Telegram delivery require a separately configured notification provider.' },
]

export default function SupportPage(preferences) {
  const [form, setForm] = useState({ name: '', email: '', message: '' })
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    setSuccess('')
    setSubmitting(true)
    try {
      const { data } = await api.post('/contact', form)
      setSuccess(data.message)
      setForm({ name: '', email: '', message: '' })
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return <div className="support-page">
    <PublicNav {...preferences} />
    <main className="support-main">
      <Link to="/" className="back-home"><ArrowLeft size={15} />Back to home</Link>
      <div className="support-heading"><span className="section-kicker">SUPPORT & CONTACT</span><h1>How can we help?</h1><p>Questions about the project, local monitoring, or a community partnership? Send us a message.</p></div>
      <div className="support-layout">
        <section className="panel contact-panel"><div className="panel-heading"><div><span className="section-kicker">SEND A MESSAGE</span><h3>Contact our team</h3></div><Mail size={18} /></div>
          <form className="support-form" onSubmit={submit}><label>Your name<input required minLength="2" maxLength="100" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Full name" /></label><label>Email address<input required type="email" maxLength="254" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@example.com" /></label><label>Message<textarea required minLength="10" maxLength="3000" rows="5" value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} placeholder="How can we help?" /></label>{error && <p className="form-error" role="alert">{error}</p>}{success && <p className="form-success" role="status">{success}</p>}<button className="button button-primary form-submit" disabled={submitting}>{submitting ? 'Sending…' : 'Send message'}<ArrowRight size={16} /></button></form>
        </section>
        <aside className="support-side">
          <section className="panel emergency-panel"><div className="panel-heading"><div><span className="section-kicker">IN AN EMERGENCY</span><h3>Emergency contacts</h3></div><Phone size={18} /></div><div className="support-emergency-list">{emergencyContacts.map((item) => <a key={item.number} href={`tel:${item.number}`}><span>{item.title}</span><strong>{item.number}</strong></a>)}</div><p className="number-verification"><AlertTriangle size={14} />Confirm numbers and coverage with local authorities before public launch.</p></section>
          <section className="support-contact-note"><span><ShieldCheck size={18} /></span><div><strong>Not an official emergency channel</strong><p>This form is for project support only. Do not send urgent requests here.</p></div></section>
        </aside>
      </div>
      <section className="faq-section"><div className="faq-heading"><span className="section-kicker">HELP CENTER</span><h2>Frequently asked questions</h2></div><div className="faq-list">{faqs.map((item) => <details className="faq-item" key={item.question}><summary>{item.question}<ChevronDown size={17} /></summary><p>{item.answer}</p></details>)}</div></section>
      <div className="support-footer"><span><MapPin size={15} />Community monitoring prototype · Nepal</span><Link to="/dashboard/rapti">View Rapti monitor<ArrowRight size={14} /></Link></div>
    </main>
    <footer className="site-footer compact-footer"><p>© {COPYRIGHT_YEAR} Sachet Nepal. Verify local emergency information before launch.</p></footer>
  </div>
}
