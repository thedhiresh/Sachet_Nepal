import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Menu, Moon, Mountain, Sun, X } from 'lucide-react'
import { useAuth } from '../lib/useAuth.js'

export default function PublicNav({ language = 'en', toggleLanguage, dark, toggleTheme }) {
  const { user, logout } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)

  return (
    <header className="public-nav">
      <Link to="/" className="brand-lockup" aria-label="Sachet Nepal home">
        <span className="brand-symbol"><Mountain size={21} /></span>
        <span><strong>Sachet Nepal</strong><small>Stay alert before disaster strikes</small></span>
      </Link>
      <button className="mobile-menu-button" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}>
        {menuOpen ? <X size={21} /> : <Menu size={21} />}
      </button>
      <nav className={`public-links ${menuOpen ? 'is-open' : ''}`} aria-label="Main navigation">
        <a href="/#how-it-works" onClick={() => setMenuOpen(false)}>{language === 'ne' ? 'कसरी काम गर्छ' : 'How it works'}</a>
        <a href="/#reviews" onClick={() => setMenuOpen(false)}>{language === 'ne' ? 'प्रतिक्रिया' : 'Reviews'}</a>
        <Link to="/support" onClick={() => setMenuOpen(false)}>{language === 'ne' ? 'सम्पर्क' : 'Contact'}</Link>
      </nav>
      <div className="nav-tools">
        <button className="language-toggle" onClick={toggleLanguage} aria-label="Change language">{language === 'en' ? 'नेपाली' : 'English'}</button>
        <button className="theme-toggle" onClick={toggleTheme} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
        {user ? (
          <div className="profile-wrap">
            <button className="profile-trigger" onClick={() => setProfileOpen((open) => !open)} aria-expanded={profileOpen}>
              <span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span><span className="profile-name">{user.name.split(' ')[0]}</span><ChevronDown size={15} />
            </button>
            {profileOpen && <div className="profile-menu">
              <span className="profile-email">{user.email}</span>
              <Link to="/dashboard/profile">Profile</Link>
              <Link to="/dashboard">Dashboard</Link>
              {user.role === 'admin' && <Link to="/admin">Admin</Link>}
              <button onClick={() => { logout(); setProfileOpen(false) }}>Log out</button>
            </div>}
          </div>
        ) : (
          <div className="auth-links"><Link to="/login" className="login-link">Log in</Link><Link to="/signup" className="button button-primary button-small">Sign up</Link></div>
        )}
      </div>
    </header>
  )
}
