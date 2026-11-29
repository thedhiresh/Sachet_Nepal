import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from './lib/useAuth.js'

const DashboardLayout = lazy(() => import('./components/DashboardLayout.jsx'))
const LandingPage = lazy(() => import('./pages/LandingPage.jsx'))
const AuthPage = lazy(() => import('./pages/AuthPage.jsx'))
const DashboardHome = lazy(() => import('./pages/DashboardHome.jsx'))
const RegionDashboard = lazy(() => import('./pages/RegionDashboard.jsx'))
const PlacesPage = lazy(() => import('./pages/PlacesPage.jsx'))
const SupportPage = lazy(() => import('./pages/SupportPage.jsx'))
const AdminPage = lazy(() => import('./pages/AdminPage.jsx'))
const ProfilePage = lazy(() => import('./pages/ProfilePage.jsx'))

function ProtectedRoute({ children, adminOnly = false }) {
  const { user, authLoading } = useAuth()
  const location = useLocation()
  if (authLoading) return <div className="full-loading" role="status">Checking your sign-in…</div>
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (adminOnly && user.role !== 'admin') return <Navigate to="/dashboard" replace />
  return children
}

export default function App() {
  const [language, setLanguage] = useState(localStorage.getItem('sachet.language') || 'en')
  const [dark, setDark] = useState(localStorage.getItem('sachet.theme') === 'dark')
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('sachet.theme', dark ? 'dark' : 'light')
  }, [dark])

  useEffect(() => {
    if (location.pathname.startsWith('/dashboard')) document.title = `Dashboard | Sachet Nepal`
    else if (location.pathname === '/admin') document.title = 'Admin | Sachet Nepal'
    else document.title = 'Sachet Nepal | Stay alert before disaster strikes'
  }, [location.pathname])

  const preferences = {
    language,
    toggleLanguage: () => setLanguage((previous) => {
      const next = previous === 'en' ? 'ne' : 'en'
      localStorage.setItem('sachet.language', next)
      return next
    }),
    dark,
    toggleTheme: () => setDark((previous) => !previous),
  }

  function handleLogout() {
    logout()
    navigate('/')
  }

  return (
    <Suspense fallback={<div className="full-loading" role="status">Loading Sachet Nepal…</div>}>
    <Routes>
      <Route path="/" element={<LandingPage {...preferences} />} />
      <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <AuthPage mode="login" />} />
      <Route path="/signup" element={user ? <Navigate to="/dashboard" replace /> : <AuthPage mode="signup" />} />
      <Route path="/support" element={<SupportPage {...preferences} />} />
      <Route path="/dashboard" element={<ProtectedRoute><DashboardLayout {...preferences} onLogout={handleLogout} /></ProtectedRoute>}>
        <Route index element={<DashboardHome />} />
        <Route path="rapti" element={<RegionDashboard region="rapti" />} />
        <Route path="koshi" element={<RegionDashboard region="koshi" />} />
        <Route path="places" element={<PlacesPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>
      <Route path="/admin" element={<ProtectedRoute adminOnly><AdminPage {...preferences} onLogout={handleLogout} /></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  )
}
