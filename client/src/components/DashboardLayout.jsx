import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Activity, Bell, ChevronDown, ChevronRight, CircleHelp, LayoutDashboard, LogOut, MapPinned, Menu, Moon, Mountain, PhoneCall, Shield, Sun, X } from 'lucide-react'
import { emergencyContacts } from '../lib/content.js'
import { useAuth } from '../lib/useAuth.js'

const titles = {
  '/dashboard': 'Home',
  '/dashboard/rapti': 'Rapti monitoring',
  '/dashboard/koshi': 'Koshi monitoring',
  '/dashboard/places': 'Places in Rapti',
  '/dashboard/profile': 'Your profile',
}

export default function DashboardLayout({ language, toggleLanguage, dark, toggleTheme, onLogout }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [placesExpanded, setPlacesExpanded] = useState(true)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [noticeOpen, setNoticeOpen] = useState(false)
  const { user } = useAuth()
  const location = useLocation()
  const title = titles[location.pathname] || 'Dashboard'

  return (
    <div className="dashboard-app">
      {sidebarOpen && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
      <aside className={`dashboard-sidebar ${sidebarOpen ? 'sidebar-visible' : ''}`}>
        <Link to="/" className="brand-lockup sidebar-brand"><span className="brand-symbol"><Mountain size={20} /></span><span><strong>Sachet Nepal</strong><small>Stay alert before disaster strikes</small></span><button className="sidebar-close" aria-label="Close navigation" onClick={(event) => { event.preventDefault(); setSidebarOpen(false) }}><X size={19} /></button></Link>
        <div className="sidebar-caption">MONITORING</div>
        <nav className="dashboard-nav" aria-label="Dashboard navigation">
          <NavLink end to="/dashboard" onClick={() => setSidebarOpen(false)}><LayoutDashboard size={18} />Home</NavLink>
          <button className={`nav-parent ${location.pathname.includes('/dashboard/rapti') || location.pathname.includes('/dashboard/koshi') || location.pathname.includes('/dashboard/places') ? 'nav-active' : ''}`} onClick={() => setPlacesExpanded((open) => !open)} aria-expanded={placesExpanded}>
            <MapPinned size={18} />Places{placesExpanded ? <ChevronDown className="nav-chevron" size={15} /> : <ChevronRight className="nav-chevron" size={15} />}
          </button>
          {placesExpanded && <div className="subnav">
            <NavLink to="/dashboard/rapti" onClick={() => setSidebarOpen(false)}><span className="subnav-dot dot-live" />Rapti<span className="live-tag">LIVE</span></NavLink>
            <NavLink to="/dashboard/koshi" onClick={() => setSidebarOpen(false)}><span className="subnav-dot dot-demo" />Koshi<span className="demo-tag">DEMO</span></NavLink>
            <NavLink to="/dashboard/places" onClick={() => setSidebarOpen(false)}><span className="subnav-dot dot-places" />Nearby help</NavLink>
          </div>}
          <NavLink to="/support" onClick={() => setSidebarOpen(false)}><CircleHelp size={18} />Support / Contact</NavLink>
          {user?.role === 'admin' && <NavLink to="/admin" onClick={() => setSidebarOpen(false)}><Shield size={18} />Admin tools</NavLink>}
        </nav>
        <div className="emergency-block">
          <div className="emergency-heading"><span>EMERGENCY CALLS</span><i /></div>
          {emergencyContacts.map((contact) => <a key={contact.number} href={`tel:${contact.number}`} className={`emergency-link emergency-${contact.number}`}><span className="emergency-call-icon"><Activity size={15} /></span><span>{contact.title}</span><strong>{contact.number}</strong></a>)}
          <p>Verify numbers with local authorities before public launch.</p>
        </div>
        <button className="sidebar-help" onClick={() => window.location.assign('/support')}><CircleHelp size={16} />Need help? Contact us</button>
      </aside>
      <nav className="emergency-mobile-dock" aria-label="Emergency calls">
        {emergencyContacts.map((contact) => <a key={contact.number} href={`tel:${contact.number}`} aria-label={`Call ${contact.title}, ${contact.number}`}><PhoneCall size={17} /><span>{contact.title}</span><strong>{contact.number}</strong></a>)}
      </nav>

      <main className="dashboard-main">
        <header className="dashboard-topbar">
          <div className="dashboard-page-title"><button className="sidebar-toggle" onClick={() => setSidebarOpen(true)} aria-label="Open dashboard navigation"><Menu size={21} /></button><div><span>COMMUNITY MONITORING</span><h1>{title}</h1></div></div>
          <div className="topbar-actions">
            <button className="language-toggle" onClick={toggleLanguage} aria-label="Change language">{language === 'en' ? 'नेपाली' : 'English'}</button>
            <button className="theme-toggle" onClick={toggleTheme} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
            <div className="notification-wrap"><button className="topbar-icon" onClick={() => setNoticeOpen((open) => !open)} aria-label="Notifications" aria-expanded={noticeOpen}><Bell size={18} /><i /></button>
              {noticeOpen && <div className="notification-popover"><strong>Notifications</strong><p>New updates will appear here when a sensor reports a zone change.</p><Link to="/dashboard/rapti">View Rapti status</Link></div>}
            </div>
            <div className="profile-wrap"><button className="dashboard-profile" onClick={() => setUserMenuOpen((open) => !open)} aria-expanded={userMenuOpen}><span className="avatar">{user?.name?.slice(0, 1).toUpperCase()}</span><span className="profile-name">{user?.name}</span><ChevronDown size={15} /></button>
              {userMenuOpen && <div className="profile-menu"><span className="profile-email">{user?.email}</span><Link to="/dashboard/profile">Profile</Link><Link to="/dashboard">Dashboard home</Link>{user?.role === 'admin' && <Link to="/admin">Admin tools</Link>}<button onClick={onLogout}><LogOut size={15} />Log out</button></div>}
            </div>
          </div>
        </header>
        <div className="dashboard-content"><Outlet /></div>
        <footer className="dashboard-footer"><span>Sachet Nepal is a community monitoring prototype, not an official forecast.</span><Link to="/support">Contact support</Link></footer>
      </main>
    </div>
  )
}
