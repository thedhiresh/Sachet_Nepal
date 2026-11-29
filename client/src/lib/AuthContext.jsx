import { useEffect, useMemo, useState } from 'react'
import AuthContext from './authContext.js'
import api from './api.js'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(Boolean(localStorage.getItem('sachet.accessToken')))

  useEffect(() => {
    if (!localStorage.getItem('sachet.accessToken')) return
    api.get('/auth/me')
      .then(({ data }) => setUser(data.user))
      .catch(() => localStorage.removeItem('sachet.accessToken'))
      .finally(() => setAuthLoading(false))
  }, [])

  async function authenticate(path, credentials) {
    const { data } = await api.post(`/auth/${path}`, credentials)
    localStorage.setItem('sachet.accessToken', data.accessToken)
    setUser(data.user)
    return data.user
  }

  function logout() {
    localStorage.removeItem('sachet.accessToken')
    setUser(null)
  }

  const value = useMemo(() => ({
    user,
    authLoading,
    login: (credentials) => authenticate('login', credentials),
    register: (credentials) => authenticate('register', credentials),
    logout,
  }), [user, authLoading])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
