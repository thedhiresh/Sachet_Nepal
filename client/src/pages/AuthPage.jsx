import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Mountain, ShieldCheck } from 'lucide-react'
import { useAuth } from '../lib/useAuth.js'
import { getApiError } from '../lib/api.js'

export default function AuthPage({ mode }) {
  const isSignup = mode === 'signup'
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  async function submit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (isSignup) await register(form)
      else await login({ email: form.email, password: form.password })
      navigate(location.state?.from || '/dashboard', { replace: true })
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-story">
        <Link to="/" className="brand-lockup auth-brand"><span className="brand-symbol"><Mountain size={21} /></span><span><strong>Sachet Nepal</strong><small>Stay alert before disaster strikes</small></span></Link>
        <div className="auth-story-content"><span className="auth-shield"><ShieldCheck size={25} /></span><div className="section-kicker">LOCAL SIGNAL. COMMUNITY SAFETY.</div><h1>Useful local information, when it matters.</h1><p>Sign in to view Rapti monitoring, nearby places, current alerts, and practical preparedness resources.</p>
          <div className="auth-disclaimer"><strong>Prototype notice</strong><span>This dashboard supports awareness and does not replace official forecasts or emergency instructions.</span></div>
        </div>
        <small className="auth-footnote">For emergencies, contact local authorities.</small>
      </div>
      <section className="auth-form-side">
        <Link to="/" className="back-home"><ArrowLeft size={16} /> Back to home</Link>
        <form className="auth-form" onSubmit={submit}>
          <span className="section-kicker">{isSignup ? 'CREATE AN ACCOUNT' : 'WELCOME BACK'}</span>
          <h2>{isSignup ? 'Join Sachet Nepal' : 'Sign in to your account'}</h2>
          <p>{isSignup ? 'Create an account to access monitoring and community features.' : 'Enter your email and password to continue.'}</p>
          {isSignup && <label>Full name<input autoComplete="name" required minLength="2" maxLength="100" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Your name" /></label>}
          <label>Email address<input type="email" autoComplete="email" required maxLength="254" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@example.com" /></label>
          <label>Password<input type="password" autoComplete={isSignup ? 'new-password' : 'current-password'} required minLength={isSignup ? 10 : 1} maxLength="128" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder={isSignup ? 'At least 10 characters' : 'Your password'} /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary form-submit" disabled={loading}>{loading ? 'Please wait…' : isSignup ? 'Create account' : 'Sign in'}<ArrowRight size={16} /></button>
          <p className="auth-switch">{isSignup ? 'Already have an account?' : 'New to Sachet Nepal?'} <Link to={isSignup ? '/login' : '/signup'}>{isSignup ? 'Log in' : 'Create an account'}</Link></p>
          <small className="auth-privacy">Passwords are stored as salted, one-way hashes.</small>
        </form>
      </section>
    </main>
  )
}
