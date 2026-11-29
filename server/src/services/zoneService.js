const DEFAULT_THRESHOLDS = Object.freeze({
  alertEnterCm: 30,
  alertExitCm: 32,
  dangerEnterCm: 15,
  dangerExitCm: 17,
})

function classifyZone(distanceCm, currentZone = 'SAFE', thresholds = DEFAULT_THRESHOLDS) {
  if (!Number.isFinite(distanceCm) || distanceCm < 0) {
    throw new TypeError('distanceCm must be a non-negative number')
  }

  const { alertEnterCm, alertExitCm, dangerEnterCm, dangerExitCm } = thresholds
  if (!(dangerEnterCm < dangerExitCm && dangerExitCm < alertEnterCm && alertEnterCm < alertExitCm)) {
    throw new RangeError('Thresholds must satisfy danger enter < danger exit < alert enter < alert exit')
  }

  if (distanceCm <= dangerEnterCm) return 'DANGER'
  if (currentZone === 'DANGER') return distanceCm < dangerExitCm ? 'DANGER' : 'ALERT'
  if (distanceCm <= alertEnterCm) return 'ALERT'
  if (currentZone === 'ALERT' && distanceCm < alertExitCm) return 'ALERT'
  return 'SAFE'
}

module.exports = { DEFAULT_THRESHOLDS, classifyZone }
