const cache = new Map()
const CACHE_TTL_MS = 5 * 60 * 1000

function airQualityCategory(aqi) {
  if (aqi <= 50) return 'Good'
  if (aqi <= 100) return 'Moderate'
  if (aqi <= 150) return 'Unhealthy for sensitive groups'
  if (aqi <= 200) return 'Unhealthy'
  if (aqi <= 300) return 'Very unhealthy'
  return 'Hazardous'
}

async function getWeather(region) {
  const cached = cache.get(region.slug)
  if (cached && cached.expiresAt > Date.now()) return cached.value

  const coordinates = `latitude=${encodeURIComponent(region.latitude)}&longitude=${encodeURIComponent(region.longitude)}`
  const weatherUrl = `https://api.open-meteo.com/v1/forecast?${coordinates}&current=temperature_2m,relative_humidity_2m&timezone=Asia%2FKathmandu`
  const airUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?${coordinates}&current=us_aqi&timezone=Asia%2FKathmandu`
  const [weatherResponse, airResponse] = await Promise.all([
    fetch(weatherUrl, { signal: AbortSignal.timeout(8000) }),
    fetch(airUrl, { signal: AbortSignal.timeout(8000) }),
  ])
  if (!weatherResponse.ok || !airResponse.ok) {
    throw new Error('Open-Meteo weather service returned an unsuccessful response')
  }
  const [weather, air] = await Promise.all([weatherResponse.json(), airResponse.json()])
  const temperature = weather.current?.temperature_2m
  const humidity = weather.current?.relative_humidity_2m
  const aqi = air.current?.us_aqi
  if (![temperature, humidity, aqi].every(Number.isFinite)) {
    throw new Error('Open-Meteo returned incomplete current conditions')
  }

  const value = {
    temperatureC: temperature,
    humidityPercent: humidity,
    aqi,
    aqiCategory: airQualityCategory(aqi),
    observedAt: weather.current.time,
    source: 'Open-Meteo',
  }
  cache.set(region.slug, { value, expiresAt: Date.now() + CACHE_TTL_MS })
  return value
}

module.exports = { getWeather, airQualityCategory }
