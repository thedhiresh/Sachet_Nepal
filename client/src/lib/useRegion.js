import { useCallback, useEffect, useState } from 'react'
import { io } from 'socket.io-client'
import api, { getApiError } from './api.js'

const realtimeEnabled = import.meta.env.VITE_REALTIME_ENABLED !== 'false'

export default function useRegion(region) {
  const [status, setStatus] = useState(null)
  const [readings, setReadings] = useState([])
  const [alerts, setAlerts] = useState([])
  const [weather, setWeather] = useState(null)
  const [weatherError, setWeatherError] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [range, setRange] = useState('24h')
  const [live, setLive] = useState(false)

  const loadReadings = useCallback(async () => {
    try {
      const { data } = await api.get(`/regions/${region}/readings?range=${range}`)
      setReadings(data.readings || [])
    } catch (requestError) {
      setError(getApiError(requestError))
    }
  }, [region, range])

  const loadStatus = useCallback(async () => {
    try {
      const { data } = await api.get(`/regions/${region}/status`)
      setStatus(data)
      setError('')
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }, [region])

  const loadAlerts = useCallback(async () => {
    try {
      const { data } = await api.get(`/regions/${region}/alerts`)
      setAlerts(data.alerts || [])
    } catch (requestError) {
      setError(getApiError(requestError))
    }
  }, [region])

  useEffect(() => {
    let active = true
    Promise.allSettled([
      api.get(`/regions/${region}/status`),
      api.get(`/regions/${region}/readings?range=${range}`),
      api.get(`/regions/${region}/alerts`),
      region === 'rapti' ? api.get(`/regions/${region}/weather`) : Promise.resolve({ data: null }),
    ]).then((results) => {
      if (!active) return
      if (results[0].status === 'fulfilled') setStatus(results[0].value.data)
      else setError(getApiError(results[0].reason))
      if (results[1].status === 'fulfilled') setReadings(results[1].value.data.readings || [])
      if (results[2].status === 'fulfilled') setAlerts(results[2].value.data.alerts || [])
      if (results[3].status === 'fulfilled') setWeather(results[3].value.data)
      else setWeatherError(getApiError(results[3].reason))
      setLoading(false)
    })
    return () => { active = false }
  }, [region, range])

  useEffect(() => {
    if (region !== 'rapti' || !realtimeEnabled) return undefined
    const socket = io()
    socket.on('connect', () => {
      setLive(true)
      socket.emit('join-region', region)
    })
    socket.on('disconnect', () => setLive(false))
    socket.on('reading', (event) => {
      if (event.region !== region) return
      const reading = event.reading
      setStatus((previous) => previous ? {
        ...previous,
        status: { ...previous.status, zone: reading.zone, distanceCm: reading.distanceCm, flow: reading.flow, timestamp: reading.timestamp, deviceOnline: true },
      } : previous)
      setReadings((previous) => [...previous, reading].slice(-5000))
      if (event.alert) setAlerts((previous) => [event.alert, ...previous].slice(0, 100))
    })
    return () => socket.disconnect()
  }, [region])

  useEffect(() => {
    if (region !== 'rapti') return undefined
    const interval = window.setInterval(() => {
      loadStatus()
      if (!realtimeEnabled) {
        loadReadings()
        loadAlerts()
      }
    }, 60000)
    return () => window.clearInterval(interval)
  }, [region, loadStatus, loadReadings, loadAlerts])

  return { status, readings, alerts, weather, weatherError, error, loading, range, setRange, reload: loadStatus, loadReadings, live }
}
