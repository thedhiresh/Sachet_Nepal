import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, ArrowDown, ArrowRight, Check, ChevronLeft, ChevronRight, CloudRain, Droplets, HeartHandshake, MapPin, Mountain, Radio, Shield, Star, Users, Waves, X } from 'lucide-react'
import PublicNav from '../components/PublicNav.jsx'
import { useAuth } from '../lib/useAuth.js'
import api, { getApiError } from '../lib/api.js'

const translations = {
  en: {
    eyebrow: 'LOCAL SIGNAL. COMMUNITY SAFETY.',
    heroTitle: 'A little more warning can make a world of difference.',
    heroBody: 'Sachet Nepal connects local water monitoring with clear, timely information—so communities can stay informed and act on official guidance.',
    dashboard: 'Open Dashboard',
    problemTitle: 'When every minute matters, local information matters.',
    problemBody: 'Floods and landslides in Nepal threaten lives, homes, and livelihoods. Communities can have little or no local early warning, especially when conditions change quickly.',
    whyTitle: 'Why it needs to be solved',
    workflowTitle: 'From a sensor reading to a clearer picture.',
    reviewTitle: 'Built with communities in mind.',
  },
  ne: {
    eyebrow: 'स्थानीय संकेत। सामुदायिक सुरक्षा।',
    heroTitle: 'थोरै थप पूर्वसूचनाले ठूलो फरक पार्न सक्छ।',
    heroBody: 'सचेत नेपालले स्थानीय पानीको निगरानीलाई स्पष्ट र समयमै जानकारीसँग जोड्छ, ताकि समुदाय सूचित रहन र आधिकारिक निर्देशनअनुसार काम गर्न सकून्।',
    dashboard: 'ड्यासबोर्ड खोल्नुहोस्',
    problemTitle: 'हरेक मिनेट महत्त्वपूर्ण हुँदा, स्थानीय जानकारी महत्त्वपूर्ण हुन्छ।',
    problemBody: 'नेपालमा बाढी र पहिरोले जीवन, घर र जीविकोपार्जनमा जोखिम पुर्‍याउँछन्। अवस्था छिटो बदलिँदा समुदायमा स्थानीय पूर्वसूचना नहुन सक्छ।',
    whyTitle: 'किन समाधान आवश्यक छ',
    workflowTitle: 'सेन्सर रिडिङदेखि स्पष्ट जानकारीसम्म।',
    reviewTitle: 'समुदायलाई ध्यानमा राखेर बनाइएको।',
  },
}
const COPYRIGHT_YEAR = new Date().getFullYear()

const factors = [
  { icon: CloudRain, title: 'Monsoon conditions', text: 'Heavy rain can change local water conditions quickly.', data: 'Add verified local rainfall data' },
  { icon: MapPin, title: 'Remote communities', text: 'Local observations help bridge gaps between communities and information sources.', data: 'Add verified coverage data' },
  { icon: Radio, title: 'Delayed alerts', text: 'A local signal can help people pay attention sooner and check official guidance.', data: 'Add verified warning-time data' },
  { icon: HeartHandshake, title: 'Preventable losses', text: 'Preparedness and timely action can help reduce harm.', data: 'Add verified impact data' },
]

const workflow = [
  { icon: Waves, title: 'Sensor', detail: 'ESP32 + ultrasonic distance reading' },
  { icon: Radio, title: 'Cloud / server', detail: 'Secure reading sent to the service' },
  { icon: Activity, title: 'Three-level classification', detail: 'Safe · Alert · Danger' },
  { icon: Droplets, title: 'On-site warning', detail: 'Indicator bulbs + LCD stay local' },
  { icon: Users, title: 'Community dashboard', detail: 'Status updates and safety information' },
]

function StatusPill({ zone = 'SAFE' }) {
  return <span className={`status-pill status-${zone.toLowerCase()}`}><i />{zone}</span>
}

export default function LandingPage(preferences) {
  const { language } = preferences
  const copy = translations[language]
  const { user } = useAuth()
  const [status, setStatus] = useState(null)
  const [reviews, setReviews] = useState([])
  const [reviewIndex, setReviewIndex] = useState(0)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: '' })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const loadStatus = () => api.get('/regions/rapti/status')
      .then(({ data }) => { if (active) setStatus(data.status) })
      .catch(() => { if (active) setStatus(null) })
    loadStatus()
    const interval = window.setInterval(loadStatus, 30000)
    api.get('/reviews').then(({ data }) => { if (active) setReviews(data.reviews) }).catch(() => {})
    return () => { active = false; window.clearInterval(interval) }
  }, [])

  async function submitReview(event) {
    event.preventDefault()
    setError('')
    try {
      const { data } = await api.post('/reviews', reviewForm)
      setMessage(data.message)
      setReviewOpen(false)
      setReviewForm({ rating: 5, comment: '' })
    } catch (requestError) {
      setError(getApiError(requestError))
    }
  }

  const review = reviews[reviewIndex]

  return (
    <div className="public-page">
      <PublicNav {...preferences} />
      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <span className="eyebrow"><span className="eyebrow-line" />{copy.eyebrow}</span>
            <h1>{copy.heroTitle}</h1>
            <p>{copy.heroBody}</p>
            <div className="hero-actions">
              <Link to={user ? '/dashboard' : '/login'} className="button button-primary">{copy.dashboard}<ArrowRight size={17} /></Link>
              <a className="button button-quiet" href="#how-it-works">See how it works<ArrowDown size={16} /></a>
            </div>
            <div className="hero-trust"><span><Shield size={16} /> Community-first monitoring</span><span><Check size={16} /> Works with on-site alerts</span></div>
          </div>
          <div className="hero-visual">
            <div className="hero-map">
              <div className="hero-map-top"><span className="map-live"><i /> LIVE MONITORING</span><span className="map-place"><MapPin size={14} /> Bharatpur, Rapti</span></div>
              <div className="contour contour-a" /><div className="contour contour-b" /><div className="contour contour-c" />
              <div className="river-line" />
              <div className="sensor-point"><span className="sensor-wave" /><span className="sensor-wave sensor-wave-two" /><span className="sensor-dot"><Waves size={16} /></span></div>
              <span className="map-label label-river">RAPTI RIVER</span>
              <span className="map-label label-town">BHARATPUR</span>
              <div className="status-card-floating"><span className="status-mini-icon"><Activity size={17} /></span><span><small>RAPTI MONITOR</small><strong>{status?.distanceCm == null ? 'Awaiting reading' : `${status.distanceCm} cm from water`}</strong></span><StatusPill zone={status?.distanceCm == null ? 'UNKNOWN' : status.zone} /></div>
              <div className="map-coordinate">27.6767° N&nbsp; 84.4328° E</div>
            </div>
            <span className="visual-caption"><span className="caption-dot" /> One local reading at a time</span>
          </div>
        </section>

        <section className="problem-section section-pad">
          <div className="section-kicker">THE CHALLENGE</div>
          <div className="problem-layout"><h2>{copy.problemTitle}</h2><div><p>{copy.problemBody}</p><a className="inline-link" href="#why">{language === 'ne' ? 'समाधान हेर्नुहोस्' : 'See why local monitoring helps'} <ArrowRight size={15} /></a></div></div>
        </section>

        <section id="why" className="why-section section-pad">
          <div className="section-heading"><div><div className="section-kicker">WHY LOCAL MATTERS</div><h2>{copy.whyTitle}</h2></div><p>Better awareness starts with useful, locally relevant information—not unverified predictions.</p></div>
          <div className="factor-grid">
            {factors.map(({ icon: Icon, title, text, data }, index) => <article className="factor-card" key={title}>
              <span className="factor-number">0{index + 1}</span><span className="factor-icon"><Icon size={20} /></span><h3>{title}</h3><p>{text}</p><small>{data}</small>
            </article>)}
          </div>
          <p className="data-note"><Shield size={15} /> Statistics will only be shown after local sources are verified.</p>
        </section>

        <section id="how-it-works" className="workflow-section section-pad">
          <div className="section-heading"><div><div className="section-kicker">A SIMPLE, CONNECTED FLOW</div><h2>{copy.workflowTitle}</h2></div><p>Local hardware remains able to classify and signal even if the internet connection drops.</p></div>
          <div className="workflow-track">
            {workflow.map(({ icon: Icon, title, detail }, index) => <div className="workflow-step" key={title}>
              <div className={`workflow-icon ${index === 2 ? 'workflow-highlight' : ''}`}><Icon size={21} /><span>{index + 1}</span></div><h3>{title}</h3><p>{detail}</p>
              {index < workflow.length - 1 && <span className="workflow-arrow"><ArrowRight size={17} /></span>}
            </div>)}
          </div>
          <div className="safety-notice"><Shield size={17} /><p><strong>A supporting signal—not an official forecast.</strong> Sachet Nepal is an early-warning prototype. Follow notices from local authorities; thresholds require field calibration.</p></div>
        </section>

        <section id="reviews" className="reviews-section section-pad">
          <div className="review-top"><div><div className="section-kicker">COMMUNITY VOICES</div><h2>{copy.reviewTitle}</h2></div>
            {user ? <button className="button button-outline" onClick={() => { setError(''); setReviewOpen(true) }}>Share your experience<ArrowRight size={15} /></button> : <Link className="button button-outline" to="/login">Sign in to leave a review<ArrowRight size={15} /></Link>}
          </div>
          {review ? <div className="review-card">
            <div className="review-stars" aria-label={`${review.rating} out of 5 stars`}>{Array.from({ length: 5 }, (_, i) => <Star key={i} size={17} fill={i < review.rating ? 'currentColor' : 'none'} />)}</div>
            <blockquote>“{review.comment}”</blockquote><div className="review-person"><span className="review-avatar">{review.name.slice(0, 1)}</span><span><strong>{review.name}</strong><small>Community member</small></span></div>
            {reviews.length > 1 && <div className="review-controls"><button aria-label="Previous review" onClick={() => setReviewIndex((reviewIndex - 1 + reviews.length) % reviews.length)}><ChevronLeft size={18} /></button><span>{reviewIndex + 1} / {reviews.length}</span><button aria-label="Next review" onClick={() => setReviewIndex((reviewIndex + 1) % reviews.length)}><ChevronRight size={18} /></button></div>}
          </div> : <div className="reviews-empty"><span className="empty-star"><Star size={20} /></span><div><h3>Community feedback will appear here</h3><p>Reviews are published after moderation. We don't display invented testimonials.</p></div><span className="review-empty-mark">“</span></div>}
          {message && <p className="form-success" role="status">{message}</p>}
        </section>

        <section className="closing-cta"><div><span className="eyebrow">STAY INFORMED. STAY PREPARED.</span><h2>Explore local monitoring for your community.</h2><p>See current Rapti readings, review nearby resources, and learn how the monitoring flow works.</p></div><Link to={user ? '/dashboard' : '/login'} className="button button-light">Open Dashboard<ArrowRight size={17} /></Link></section>
      </main>
      <footer className="site-footer"><Link to="/" className="brand-lockup"><span className="brand-symbol"><Mountain size={19} /></span><span><strong>Sachet Nepal</strong><small>Stay alert before disaster strikes</small></span></Link><p>Community-led monitoring and safety awareness.</p><div className="footer-links"><Link to="/support">Contact</Link><a href="https://www.facebook.com/" target="_blank" rel="noreferrer">Facebook</a><a href="https://www.instagram.com/" target="_blank" rel="noreferrer">Instagram</a></div><small className="copyright">© {COPYRIGHT_YEAR} Sachet Nepal. Verify local emergency information before launch.</small></footer>

      {reviewOpen && <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setReviewOpen(false)}>
        <form className="dialog-card" onSubmit={submitReview}>
          <div className="dialog-heading"><div><span className="section-kicker">COMMUNITY VOICES</span><h2>Share a review</h2></div><button type="button" className="icon-button" onClick={() => setReviewOpen(false)} aria-label="Close dialog"><X size={18} /></button></div>
          <p className="dialog-intro">Your review will be visible after an administrator approves it.</p>
          <label>Rating <select value={reviewForm.rating} onChange={(event) => setReviewForm({ ...reviewForm, rating: Number(event.target.value) })}>{[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} {rating === 1 ? 'star' : 'stars'}</option>)}</select></label>
          <label>Comment <textarea minLength="10" maxLength="1000" required rows="4" value={reviewForm.comment} onChange={(event) => setReviewForm({ ...reviewForm, comment: event.target.value })} placeholder="What would you like others to know?" /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary form-submit" type="submit">Submit for review<ArrowRight size={16} /></button>
        </form>
      </div>}
    </div>
  )
}
