import { Link } from 'react-router-dom'
import { ArrowLeft, KeyRound, ShieldCheck, UserRound } from 'lucide-react'
import { useAuth } from '../lib/useAuth.js'

export default function ProfilePage() {
  const { user } = useAuth()

  return <div className="page-stack">
    <div className="page-intro-row"><div><span className="section-kicker">ACCOUNT</span><h2>Your profile</h2><p>Account details and sign-in information.</p></div><Link to="/dashboard" className="button button-outline button-small"><ArrowLeft size={14} />Dashboard</Link></div>
    <section className="panel profile-detail-panel"><div className="profile-large-avatar">{user?.name?.slice(0, 1).toUpperCase()}</div><div><h3>{user?.name}</h3><p>{user?.email}</p></div><span className={`role-chip role-${user?.role}`}>{user?.role}</span></section>
    <section className="panel profile-security-panel"><div className="profile-security-icon"><KeyRound size={18} /></div><div><strong>Secure account</strong><p>Your password is never shown. It is stored as a one-way hash on the server.</p></div><ShieldCheck size={18} /></section>
    <p className="profile-notice"><UserRound size={15} />For account changes, contact the Sachet Nepal administrator.</p>
  </div>
}
