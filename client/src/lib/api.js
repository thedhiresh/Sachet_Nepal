import axios from 'axios'

const api = axios.create({ baseURL: '/api', timeout: 12000 })

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('sachet.accessToken')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

export function getApiError(error) {
  return error.response?.data?.error || (error.code === 'ECONNABORTED'
    ? 'The request timed out. Please try again.'
    : 'Unable to reach the server. Check your connection and try again.')
}

export default api
